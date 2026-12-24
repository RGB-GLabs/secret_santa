import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../src/config/env.js";
import { verifyEtService } from "../src/services/verify-et.service.js";

const baseInput = {
  paymentMethod: "telebirr" as const,
  transactionId: "TB12345678",
  expectedAmount: 30,
  expectedCurrency: "ETB",
  settlementAccount: "0911223344",
  idempotencyKey: "registration-pay-1-TB12345678",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Verify.ET client", () => {
  const originalApiKey = env.VERIFY_ET_API_KEY;

  beforeEach(() => {
    env.VERIFY_ET_API_KEY = "VERIFY_BANK_ET_test_key";
    verifyEtService.resetProvider();
  });

  afterEach(() => {
    env.VERIFY_ET_API_KEY = originalApiKey;
    verifyEtService.resetProvider();
    vi.unstubAllGlobals();
  });

  it("returns unavailable when VERIFY_ET_API_KEY is not configured", async () => {
    env.VERIFY_ET_API_KEY = undefined;
    const result = await verifyEtService.verifyPayment(baseInput);
    expect(result.status).toBe("unavailable");
    expect(result.verified).toBe(false);
    expect(result.reason).toContain("VERIFY_ET_API_KEY");
  });

  it("calls POST /api/verify with Telebirr fields and parses a verified result", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          success: true,
          message: "Transaction verified successfully.",
          requestId: "vrf_123",
          data: [
            {
              bank: "telebirr",
              status: "success",
              verified: true,
              amount: "30",
              currency: "ETB",
              senderName: "Abebe Bikila",
              receiverAccount: "2519****0897",
              referenceNumber: "TB12345678",
              settlementAccountMatch: {
                matched: true,
                reason: "receiver_mask_matches_visible_digits",
              },
            },
          ],
        },
        200,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await verifyEtService.verifyPayment(baseInput);

    expect(result).toMatchObject({
      status: "verified",
      verified: true,
      requestId: "vrf_123",
      amount: 30,
      currency: "ETB",
      senderName: "Abebe Bikila",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/api/verify?waitMs=");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({
      "x-api-key": "VERIFY_BANK_ET_test_key",
      "Idempotency-Key": baseInput.idempotencyKey,
    });
    expect(JSON.parse(String(init.body))).toEqual({
      bank: "telebirr",
      transactionNumber: "TB12345678",
      settlementAccount: "0911223344",
    });
  });

  it("rejects when Verify.ET returns a different amount", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          success: true,
          requestId: "vrf_amount",
          data: [
            {
              bank: "telebirr",
              status: "success",
              verified: true,
              amount: 10,
              currency: "ETB",
            },
          ],
        }),
      ),
    );

    const result = await verifyEtService.verifyPayment(baseInput);

    expect(result.status).toBe("rejected");
    expect(result.verified).toBe(false);
    expect(result.reason).toContain("Amount mismatch");
  });

  it("rejects when the settlement account does not match", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          success: true,
          requestId: "vrf_settlement",
          data: [
            {
              bank: "telebirr",
              status: "success",
              verified: true,
              amount: 30,
              currency: "ETB",
              settlementAccountMatch: {
                matched: false,
                reason: "candidate_account_mismatch",
              },
            },
          ],
        }),
      ),
    );

    const result = await verifyEtService.verifyPayment(baseInput);

    expect(result.status).toBe("rejected");
    expect(result.reason).toContain("settlement account");
  });

  it("reports unavailable on 503 and rejects on 422", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            success: false,
            message: "The service is busy and could not finish this request.",
            error: { code: "DB_QUERY_TIMEOUT" },
          },
          503,
        ),
      ),
    );
    const unavailable = await verifyEtService.verifyPayment(baseInput);
    expect(unavailable.status).toBe("unavailable");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            success: false,
            message: "Invalid Telebirr transaction number",
          },
          422,
        ),
      ),
    );
    const invalid = await verifyEtService.verifyPayment(baseInput);
    expect(invalid.status).toBe("rejected");
    expect(invalid.reason).toContain("Invalid Telebirr transaction number");
  });

  it("calls POST /api/verify with CBE reference fields for CBE payments", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        success: true,
        requestId: "vrf_cbe_1",
        data: [
          {
            bank: "cbe",
            status: "success",
            verified: true,
            amount: 30,
            currency: "ETB",
            referenceNumber: "CBE998877",
          },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await verifyEtService.verifyPayment({
      paymentMethod: "cbe",
      transactionId: "CBE998877",
      expectedAmount: 30,
      expectedCurrency: "ETB",
      settlementAccount: "1000123456789",
      idempotencyKey: "registration-cbe-CBE998877",
    });

    expect(result.status).toBe("verified");
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      bank: "cbe",
      reference: "CBE998877",
      settlementAccount: "1000123456789",
    });
  });

  it("polls queued 202 responses until the verification completes", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          {
            success: true,
            requestId: "vrf_queued",
            statusUrl: "/api/verify/vrf_queued",
            links: { statusUrl: "/api/verify/vrf_queued", pollAfterMs: 250 },
            verification: {
              requestId: "vrf_queued",
              processingStatus: "queued",
              status: "pending",
              verified: false,
            },
          },
          202,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            success: true,
            message: "Verification status.",
            requestId: "vrf_queued",
            data: {
              requestId: "vrf_queued",
              processingStatus: "completed",
              status: "success",
              verified: true,
              amount: 30,
              currency: "ETB",
            },
          },
          200,
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = await verifyEtService.verifyPayment(baseInput);

    expect(result.status).toBe("verified");
    expect(result.requestId).toBe("vrf_queued");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [pollUrl, pollInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(pollUrl).toContain("/api/verify/vrf_queued");
    expect(pollInit.method).toBe("GET");
  });
});
