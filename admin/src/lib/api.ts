export interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "USER" | "ADMIN";
  isEmailVerified: boolean;
  createdAt: string;
}

export type RegistrationPaymentStatus =
  | "PENDING"
  | "PENDING_VERIFICATION"
  | "PAID"
  | "REJECTED";

export interface AdminRegistrationPayment {
  id: string;
  userId: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  transactionId: string | null;
  status: RegistrationPaymentStatus;
  submittedAt: string | null;
  verifiedAt: string | null;
  rejectedAt: string | null;
  reviewedByAdminId: string | null;
  rejectionReason: string | null;
  verificationNotes: string | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    isActive: boolean;
    isEmailVerified: boolean;
    registrationPaymentStatus: "NOT_REQUIRED" | "PENDING" | "VERIFIED";
  };
  reviewedByAdmin: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
}

export interface AdminOverview {
  telebirrConfig: {
    requireRegistrationPayment: boolean;
    registrationFeeEtb: number;
    accountNumber: string;
    accountName: string;
  };
  users: {
    total: number;
    active: number;
    emailVerified: number;
    pendingPayment: number;
    admins: number;
  };
  registrationPayments: {
    total: number;
    pending: number;
    pendingVerification: number;
    paid: number;
    rejected: number;
    collectedEtb: number;
  };
  groups: {
    total: number;
    active: number;
    completed: number;
    totalParticipants: number;
    completedDraws: number;
  };
  groupPayments: {
    total: number;
    unpaid: number;
    pendingVerification: number;
    verified: number;
    rejected: number;
    collectedEtb: number;
  };
  recentGroups: Array<{
    id: string;
    name: string;
    status: string;
    visibility: string;
    participationFee: number;
    currency: string;
    participantCount: number;
    drawCompleted: boolean;
    createdAt: string;
  }>;
  recentGroupPayments: Array<{
    id: string;
    groupId: string;
    groupName: string;
    participantId: string;
    participantName: string;
    amount: number;
    currency: string;
    provider: string;
    status: string;
    transactionReference: string | null;
    submittedAt: string | null;
    verifiedAt: string | null;
    rejectedAt: string | null;
    rejectionReason: string | null;
    updatedAt: string;
  }>;
}

export interface ApiHealth {
  status: string;
  timestamp: string;
  uptimeSeconds?: number;
  environment?: string;
  database?: string;
}

export class AdminApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = "AdminApiError";
  }
}

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:5000/api/v1"
).replace(/\/+$/, "");

let inMemoryToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

function readCookie(name: string): string | null {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function setAdminAccessToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAdminAccessToken(): string | null {
  return inMemoryToken;
}

async function rawRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    csrf?: boolean;
    token?: string | null;
  } = {}
): Promise<T> {
  const headers = new Headers();
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  const activeToken =
    options.token === undefined ? inMemoryToken : options.token;
  if (activeToken) {
    headers.set("Authorization", `Bearer ${activeToken}`);
  }
  if (options.csrf) {
    const csrf = readCookie("csrf_token");
    if (csrf) {
      headers.set("X-CSRF-Token", csrf);
    }
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? "GET",
    credentials: "include",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      (payload && typeof payload.message === "string" && payload.message) ||
      `Request failed (${res.status})`;
    throw new AdminApiError(res.status, message);
  }
  return (payload?.data ?? payload) as T;
}

export async function refreshAdminSession(): Promise<{
  user: AdminUser;
  accessToken: string;
} | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await rawRequest<{ user: AdminUser; accessToken: string }>(
          "/auth/refresh",
          { method: "POST", csrf: true, token: null }
        );
        setAdminAccessToken(res.accessToken);
        return res.accessToken;
      } catch {
        setAdminAccessToken(null);
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  const next = await refreshPromise;
  if (!next) return null;
  const me = await rawRequest<{ user: AdminUser }>("/users/me");
  return { user: me.user, accessToken: next };
}

async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; csrf?: boolean } = {}
): Promise<T> {
  try {
    return await rawRequest<T>(path, options);
  } catch (err) {
    if (err instanceof AdminApiError && err.status === 401) {
      const refreshed = await refreshAdminSession();
      if (refreshed) {
        return rawRequest<T>(path, options);
      }
    }
    throw err;
  }
}

export async function adminLogin(
  email: string,
  password: string
): Promise<AdminUser> {
  const data = await rawRequest<{ user: AdminUser; accessToken: string }>(
    "/auth/login",
    {
      method: "POST",
      body: { email: email.trim(), password },
      token: null,
    }
  );
  setAdminAccessToken(data.accessToken);
  if (data.user.role !== "ADMIN") {
    await adminLogout();
    throw new AdminApiError(
      403,
      "Access denied: this account does not have the ADMIN role."
    );
  }
  return data.user;
}

export async function adminLogout(): Promise<void> {
  try {
    await rawRequest("/auth/logout", { method: "POST", csrf: true });
  } catch {
    // Clear local token even if server session is already cleared
  } finally {
    setAdminAccessToken(null);
  }
}

export async function adminLogoutAll(): Promise<void> {
  try {
    await apiRequest("/auth/logout-all", { method: "POST" });
  } finally {
    setAdminAccessToken(null);
  }
}

export async function fetchAdminOverview(): Promise<AdminOverview> {
  const data = await apiRequest<{ overview: AdminOverview }>(
    "/payments/admin/overview"
  );
  return data.overview;
}

export async function fetchRegistrationPayments(params?: {
  status?: RegistrationPaymentStatus | "ALL";
  from?: string;
  to?: string;
  limit?: number;
}): Promise<AdminRegistrationPayment[]> {
  const qs = new URLSearchParams();
  if (params?.status && params.status !== "ALL") {
    qs.set("status", params.status);
  }
  if (params?.from) qs.set("from", params.from);
  if (params?.to) qs.set("to", params.to);
  qs.set("limit", String(params?.limit ?? 200));

  const data = await apiRequest<{ payments: AdminRegistrationPayment[] }>(
    `/payments/admin/registration?${qs.toString()}`
  );
  return data.payments;
}

export async function approveRegistrationPayment(
  paymentId: string,
  verificationNotes?: string
): Promise<AdminRegistrationPayment> {
  const data = await apiRequest<{ payment: AdminRegistrationPayment }>(
    `/payments/admin/registration/${paymentId}/approve`,
    {
      method: "POST",
      body: verificationNotes?.trim()
        ? { verificationNotes: verificationNotes.trim() }
        : {},
    }
  );
  return data.payment;
}

export async function rejectRegistrationPayment(
  paymentId: string,
  reason: string,
  verificationNotes?: string
): Promise<AdminRegistrationPayment> {
  const data = await apiRequest<{ payment: AdminRegistrationPayment }>(
    `/payments/admin/registration/${paymentId}/reject`,
    {
      method: "POST",
      body: {
        reason: reason.trim(),
        ...(verificationNotes?.trim()
          ? { verificationNotes: verificationNotes.trim() }
          : {}),
      },
    }
  );
  return data.payment;
}

export async function fetchApiHealth(): Promise<{
  ok: boolean;
  message: string;
  data: ApiHealth;
}> {
  const res = await fetch(`${API_BASE_URL}/health`, {
    credentials: "include",
  });
  const payload = await res.json().catch(() => null);
  return {
    ok: res.ok,
    message:
      (payload && typeof payload.message === "string" && payload.message) ||
      (res.ok ? "API is healthy" : "API degraded"),
    data: (payload?.data ?? {
      status: res.ok ? "ok" : "error",
      timestamp: new Date().toISOString(),
    }) as ApiHealth,
  };
}
