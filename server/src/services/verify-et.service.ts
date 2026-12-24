import { env } from "../config/env.js";
import { normalizeEthiopianAccountDigits } from "../utils/telebirr.js";

export type VerifyEtVerificationStatus = "verified" | "rejected" | "unavailable";

export interface VerifyEtVerificationResult {
  status: VerifyEtVerificationStatus;
  verified: boolean;
  reason?: string;
  requestId?: string;
  amount?: number;
  currency?: string;
  senderName?: string;
  receiverName?: string;
  receiverAccount?: string;
  referenceNumber?: string;
  receiptNumber?: string;
}

export type VerifyEtPaymentMethod = "telebirr";

export interface VerifyPaymentInput {
  paymentMethod: VerifyEtPaymentMethod;
  transactionId: string;
  expectedAmount: number;
  expectedCurrency?: string;
  settlementAccount?: string;
  idempotencyKey: string;
}

export interface VerifyEtProvider {
  verifyPayment(input: VerifyPaymentInput): Promise<VerifyEtVerificationResult>;
}

interface VerifyEtApiResponse {
  success?: boolean;
  message?: string;
  data?: unknown;
  requestId?: string;
  statusUrl?: string;
  estimatedWaitMs?: number;
  verification?: {
    requestId?: string;
    processingStatus?: string;
    status?: string;
    verified?: boolean;
  };
  links?: {
    statusUrl?: string;
    pollAfterMs?: number;
  };
  error?: {
    code?: string;
    message?: string;
  };
}

interface VerifyEtTransactionData {
  bank?: string;
  status?: string;
  verified?: boolean;
  amount?: number | string;
  currency?: string;
  senderName?: string;
  receiverName?: string;
  receiverAccount?: string;
  referenceNumber?: string;
  receiptNumber?: string;
  settlementAccountMatch?: {
    matched?: boolean;
    reason?: string;
    matchedSettlementAccount?: string;
    receiverAccount?: string;
  };
  processingStatus?: string;
  completedAt?: string;
  error?: string | { code?: string; message?: string };
  message?: string;
}

const POLL_INTERVAL_MS = 1_500;
const MAX_POLL_DURATION_MS = 60_000;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function extractTransactionData(body: VerifyEtApiResponse): VerifyEtTransactionData | null {
  if (Array.isArray(body.data)) {
    const first = asRecord(body.data[0]);
    return first ? (first as VerifyEtTransactionData) : null;
  }
  const record = asRecord(body.data);
  return record ? (record as VerifyEtTransactionData) : null;
}

function errorMessageFromBody(body: VerifyEtApiResponse): string | undefined {
  if (body.error?.message) return body.error.message;
  if (body.message) return body.message;
  return undefined;
}

function parseAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function isApiResponse(value: unknown): value is VerifyEtApiResponse {
  return typeof value === "object" && value !== null;
}

class HttpVerifyEtProvider implements VerifyEtProvider {
  async verifyPayment(input: VerifyPaymentInput): Promise<VerifyEtVerificationResult> {
    const apiKey = env.VERIFY_ET_API_KEY?.trim();
    if (!apiKey) {
      return {
        status: "unavailable",
        verified: false,
        reason: "Verify.ET API key is not configured. Set VERIFY_ET_API_KEY on the server.",
      };
    }

    const baseUrl = env.VERIFY_ET_BASE_URL.replace(/\/+$/, "");
    const waitMs = env.VERIFY_ET_WAIT_MS;
    const verifyUrl = `${baseUrl}/api/verify?waitMs=${waitMs}`;

    let response: Response;
    try {
      response = await fetch(verifyUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "x-api-key": apiKey,
          "Idempotency-Key": input.idempotencyKey,
        },
        body: JSON.stringify({
          bank: "telebirr",
          transactionNumber: input.transactionId,
          ...(input.settlementAccount ? { settlementAccount: input.settlementAccount } : {}),
        }),
        signal: AbortSignal.timeout(env.VERIFY_ET_TIMEOUT_MS),
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "network request failed";
      return {
        status: "unavailable",
        verified: false,
        reason: `Verify.ET is unreachable: ${detail}`,
      };
    }

    let body: VerifyEtApiResponse;
    try {
      const parsed: unknown = await response.json();
      body = isApiResponse(parsed) ? parsed : {};
    } catch {
      return {
        status: "unavailable",
        verified: false,
        reason: `Verify.ET returned an unreadable response (HTTP ${response.status})`,
      };
    }

    if (response.status === 202) {
      const requestId = body.requestId ?? body.verification?.requestId;
      if (!requestId) {
        return {
          status: "unavailable",
          verified: false,
          reason: "Verify.ET queued verification without a request ID",
        };
      }
      const statusUrl = body.statusUrl ?? body.links?.statusUrl ?? `/api/verify/${requestId}`;
      return this.pollVerification(
        baseUrl,
        apiKey,
        requestId,
        statusUrl,
        body.links?.pollAfterMs,
        input,
      );
    }

    if (!response.ok) {
      const message = errorMessageFromBody(body) ?? `Verify.ET returned HTTP ${response.status}`;
      if (response.status === 400 || response.status === 422) {
        return {
          status: "rejected",
          verified: false,
          reason: message,
          requestId: body.requestId,
        };
      }
      return {
        status: "unavailable",
        verified: false,
        reason: message,
        requestId: body.requestId,
      };
    }

    return this.interpretCompletedResponse(body, input);
  }

  private async pollVerification(
    baseUrl: string,
    apiKey: string,
    requestId: string,
    statusUrl: string,
    pollAfterMs: number | undefined,
    input: VerifyPaymentInput,
  ): Promise<VerifyEtVerificationResult> {
    const deadline = Date.now() + MAX_POLL_DURATION_MS;
    const pollUrl = statusUrl.startsWith("http")
      ? statusUrl
      : `${baseUrl}${statusUrl.startsWith("/") ? "" : "/"}${statusUrl}`;
    const interval =
      typeof pollAfterMs === "number" && pollAfterMs > 0
        ? Math.min(Math.max(pollAfterMs, 250), 5_000)
        : POLL_INTERVAL_MS;

    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, interval));

      let response: Response;
      try {
        response = await fetch(pollUrl, {
          method: "GET",
          headers: {
            Accept: "application/json",
            "x-api-key": apiKey,
          },
          signal: AbortSignal.timeout(env.VERIFY_ET_TIMEOUT_MS),
        });
      } catch (error) {
        const detail = error instanceof Error ? error.message : "network request failed";
        return {
          status: "unavailable",
          verified: false,
          reason: `Verify.ET status check failed: ${detail}`,
          requestId,
        };
      }

      let body: VerifyEtApiResponse;
      try {
        const parsed: unknown = await response.json();
        body = isApiResponse(parsed) ? parsed : {};
      } catch {
        return {
          status: "unavailable",
          verified: false,
          reason: `Verify.ET returned an unreadable status response (HTTP ${response.status})`,
          requestId,
        };
      }

      if (!response.ok) {
        return {
          status: "unavailable",
          verified: false,
          reason:
            errorMessageFromBody(body) ?? `Verify.ET status check returned HTTP ${response.status}`,
          requestId,
        };
      }

      const data = extractTransactionData(body) ?? {};
      const processingStatus = data.processingStatus ?? body.verification?.processingStatus;

      if (processingStatus === "queued" || processingStatus === "running") {
        continue;
      }

      if (!processingStatus && !data.status && !body.verification?.status) {
        continue;
      }

      return this.interpretCompletedResponse(
        { ...body, requestId: body.requestId ?? requestId },
        input,
      );
    }

    return {
      status: "unavailable",
      verified: false,
      reason: "Verify.ET verification timed out while waiting for a result",
      requestId,
    };
  }

  private interpretCompletedResponse(
    body: VerifyEtApiResponse,
    input: VerifyPaymentInput,
  ): VerifyEtVerificationResult {
    const data = extractTransactionData(body) ?? {};
    const requestId = body.requestId ?? body.verification?.requestId;

    const verifiedFlag =
      typeof data.verified === "boolean" ? data.verified : body.verification?.verified;
    const verificationStatus = data.status ?? body.verification?.status;
    const processingStatus = data.processingStatus ?? body.verification?.processingStatus;

    if (
      processingStatus === "queued" ||
      processingStatus === "running" ||
      verificationStatus === "pending"
    ) {
      return {
        status: "unavailable",
        verified: false,
        reason: "Verify.ET verification is still pending",
        requestId,
      };
    }

    if (
      verifiedFlag !== true ||
      verificationStatus === "failed" ||
      verificationStatus === "not_found"
    ) {
      const nestedError =
        typeof data.error === "string" ? data.error : (data.error?.message ?? data.error?.code);
      const reason =
        nestedError ??
        errorMessageFromBody(body) ??
        (verificationStatus
          ? `Verify.ET reported status "${verificationStatus}"`
          : "Verify.ET could not verify this transaction");

      return {
        status:
          verificationStatus === "not_found" ||
          verificationStatus === "failed" ||
          verifiedFlag === false
            ? "rejected"
            : "unavailable",
        verified: false,
        reason,
        requestId,
        amount: parseAmount(data.amount) ?? undefined,
        currency: data.currency,
      };
    }

    if (data.status === "success" || verificationStatus === "success" || verifiedFlag === true) {
      const amount = parseAmount(data.amount);
      if (amount === null) {
        return {
          status: "unavailable",
          verified: false,
          reason: "Verify.ET response did not include the verified amount",
          requestId,
        };
      }

      if (Math.abs(amount - input.expectedAmount) > 0.009) {
        return {
          status: "rejected",
          verified: false,
          reason: `Amount mismatch: Verify.ET confirmed ${amount} ${data.currency ?? "ETB"} but ${input.expectedAmount} ${input.expectedCurrency ?? "ETB"} was expected`,
          requestId,
          amount,
          currency: data.currency,
        };
      }

      const expectedCurrency = (input.expectedCurrency ?? "ETB").toUpperCase();
      if (data.currency && data.currency.toUpperCase() !== expectedCurrency) {
        return {
          status: "rejected",
          verified: false,
          reason: `Currency mismatch: Verify.ET confirmed ${data.currency} but ${expectedCurrency} was expected`,
          requestId,
          amount,
          currency: data.currency,
        };
      }

      if (data.settlementAccountMatch?.matched === false) {
        return {
          status: "rejected",
          verified: false,
          reason: `Payment was not received by the expected settlement account (${data.settlementAccountMatch.reason ?? "account mismatch"})`,
          requestId,
          amount,
          currency: data.currency,
        };
      }

      if (
        input.settlementAccount &&
        data.receiverAccount &&
        !data.receiverAccount.includes("*")
      ) {
        const expectedDigits = normalizeEthiopianAccountDigits(input.settlementAccount);
        const actualDigits = normalizeEthiopianAccountDigits(data.receiverAccount);
        if (expectedDigits && actualDigits && expectedDigits !== actualDigits) {
          return {
            status: "rejected",
            verified: false,
            reason: "Payment was sent to a different Telebirr receiver account",
            requestId,
            amount,
            currency: data.currency,
          };
        }
      }

      return {
        status: "verified",
        verified: true,
        requestId,
        amount,
        currency: data.currency ?? expectedCurrency,
        senderName: data.senderName,
        receiverName: data.receiverName,
        receiverAccount: data.receiverAccount,
        referenceNumber: data.referenceNumber,
        receiptNumber: data.receiptNumber,
      };
    }

    return {
      status: "unavailable",
      verified: false,
      reason: "Verify.ET returned an unexpected verification response",
      requestId,
    };
  }
}

export class VerifyEtService {
  private provider: VerifyEtProvider = new HttpVerifyEtProvider();

  setProvider(provider: VerifyEtProvider): void {
    this.provider = provider;
  }

  resetProvider(): void {
    this.provider = new HttpVerifyEtProvider();
  }

  async verifyPayment(input: VerifyPaymentInput): Promise<VerifyEtVerificationResult> {
    try {
      return await this.provider.verifyPayment(input);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "unexpected verification error";
      return {
        status: "unavailable",
        verified: false,
        reason: `Verify.ET verification failed: ${detail}`,
      };
    }
  }
}

export const verifyEtService = new VerifyEtService();
