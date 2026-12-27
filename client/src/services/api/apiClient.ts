/**
 * HTTP client for the Express v1 backend (`server/`).
 * Supports JWT Bearer access tokens (in-memory), HTTP-only refresh cookies,
 * single-flight 401 token rotation, and double-submit `X-CSRF-Token` headers.
 */

export const USE_MOCK_SERVICES =
  import.meta.env.VITE_USE_MOCK_SERVICES === "true";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  message: string;
  data: T;
}

export interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  token?: string | null;
  /** Attach X-CSRF-Token read from the csrf_token cookie. */
  csrf?: boolean;
  /** Skip automatic 401 refresh + retry (e.g. for /auth/* endpoints). */
  skipAuthRefresh?: boolean;
}

function resolveApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL ?? "").trim();
  // Prefer an explicit URL, otherwise stay same-origin. In development Vite
  // proxies /api to the backend; in production client/vercel.json proxies /api
  // so the HTTP-only refresh cookie is a first-party cookie.
  const raw = (configured || "/api/v1").trim().replace(/\/+$/, "");
  if (!raw) return "/api/v1";
  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);
      if (parsed.pathname === "" || parsed.pathname === "/") {
        return `${parsed.origin}/api/v1`;
      }
      return raw;
    } catch {
      return raw;
    }
  }
  return raw;
}

export const DEFAULT_BASE_URL = resolveApiBaseUrl();

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

const CSRF_STORAGE_KEY = "secret_santa.csrf_token";

function readStoredCsrfToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(CSRF_STORAGE_KEY);
    return value && value.trim().length > 0 ? value : null;
  } catch {
    return null;
  }
}

/**
 * Persist the CSRF token returned by login/refresh. The API may live on a
 * different origin (e.g. Render vs. Vercel), where document.cookie cannot read
 * the API's csrf_token cookie. Falls back to the cookie for same-origin setups.
 */
export function setCsrfToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.localStorage.setItem(CSRF_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(CSRF_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures (e.g. private mode quota); same-origin cookie fallback still works.
  }
}

function getCsrfToken(): string | null {
  return readStoredCsrfToken() ?? readCookie("csrf_token");
}

interface RefreshSessionPayload<TUser = unknown> {
  user: TUser;
  accessToken: string;
  csrfToken?: string;
}

interface RefreshLockManager {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>;
}

function getRefreshLockManager(): RefreshLockManager | null {
  if (typeof navigator === "undefined") return null;
  const locks = (navigator as unknown as { locks?: RefreshLockManager }).locks;
  return locks && typeof locks.request === "function" ? locks : null;
}

async function withCrossTabRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  const locks = getRefreshLockManager();
  if (!locks) return task();
  // Refresh tokens rotate on every call. Web Locks serializes refreshes across
  // tabs on the same origin so two tabs never submit the same old cookie and
  // trigger the server's reuse-detection logout.
  return locks.request("secret_santa.auth.refresh", task);
}

let inMemoryAccessToken: string | null = null;
let refreshInFlight: Promise<RefreshSessionPayload> | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function onUnauthorizedSession(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

function deriveErrorCode(status: number, payload: unknown): string {
  if (payload && typeof payload === "object" && "code" in payload && payload.code) {
    return String((payload as { code: unknown }).code);
  }
  if (status === 401) return "invalid_credentials";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 429) return "rate_limited";
  if (status === 400) return "validation_error";
  return "api_error";
}

function extractErrorMessage(status: number, payload: unknown): string {
  if (payload && typeof payload === "object") {
    const obj = payload as {
      message?: unknown;
      errors?: Array<{ message?: unknown }>;
    };
    if (Array.isArray(obj.errors) && obj.errors.length > 0 && obj.errors[0]?.message) {
      return String(obj.errors[0].message);
    }
    if (typeof obj.message === "string" && obj.message.trim().length > 0) {
      return obj.message;
    }
  }
  return `Request failed (${status})`;
}

export class ApiClient {
  constructor(private readonly baseUrl: string = DEFAULT_BASE_URL) { }

  private async executeFetch<T>(
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const {
      body,
      headers,
      token,
      csrf = false,
      skipAuthRefresh: _skipAuthRefresh,
      ...rest
    } = options;

    const mergedHeaders = new Headers(headers);

    if (body !== undefined && !(body instanceof FormData)) {
      mergedHeaders.set("Content-Type", "application/json");
    }

    const effectiveToken = token === undefined ? inMemoryAccessToken : token;
    if (effectiveToken) {
      mergedHeaders.set("Authorization", `Bearer ${effectiveToken}`);
    }

    if (csrf) {
      const csrfToken = getCsrfToken();
      if (csrfToken) {
        mergedHeaders.set("X-CSRF-Token", csrfToken);
      }
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...rest,
      credentials: "include",
      headers: mergedHeaders,
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
    });

    const contentType = response.headers.get("content-type") ?? "";
    const payload = contentType.includes("application/json")
      ? await response.json().catch(() => null)
      : await response.text().catch(() => null);

    if (!response.ok) {
      throw new ApiError(
        response.status,
        deriveErrorCode(response.status, payload),
        extractErrorMessage(response.status, payload),
        payload
      );
    }

    return payload as T;
  }

  private async performRefresh(): Promise<RefreshSessionPayload> {
    try {
      const res = await this.executeFetch<ApiSuccessEnvelope<RefreshSessionPayload>>(
        "/auth/refresh",
        {
          method: "POST",
          token: null,
          csrf: true,
          skipAuthRefresh: true,
        }
      );
      const data = res?.data;
      if (!data?.accessToken) {
        throw new ApiError(401, "refresh_failed", "Could not refresh your session.");
      }
      setAccessToken(data.accessToken);
      setCsrfToken(data.csrfToken ?? null);
      return data;
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        setAccessToken(null);
        setCsrfToken(null);
      }
      throw error;
    }
  }

  /**
   * Single-flight refresh shared by startup restoration, 401 retries, and any
   * direct callers. This prevents React StrictMode / parallel requests from
   * sending two refreshes with the same rotating cookie.
   */
  async refreshSession<TUser = unknown>(): Promise<RefreshSessionPayload<TUser>> {
    if (!refreshInFlight) {
      refreshInFlight = withCrossTabRefreshLock(() => this.performRefresh()).finally(() => {
        refreshInFlight = null;
      });
    }
    return refreshInFlight as Promise<RefreshSessionPayload<TUser>>;
  }

  async refreshAccessToken(): Promise<string | null> {
    try {
      const data = await this.refreshSession<unknown>();
      return data.accessToken;
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        return null;
      }
      // Network/5xx failures are transient: keep the signed-in state instead of
      // logging the user out, and let the next request retry the refresh.
      throw error;
    }
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    try {
      return await this.executeFetch<T>(path, options);
    } catch (error) {
      const shouldRetry =
        error instanceof ApiError &&
        error.status === 401 &&
        !options.skipAuthRefresh &&
        options.token === undefined;

      if (!shouldRetry) {
        throw error;
      }

      const nextToken = await this.refreshAccessToken();
      if (!nextToken) {
        unauthorizedHandler?.();
        throw error;
      }

      return this.executeFetch<T>(path, {
        ...options,
        token: nextToken,
        skipAuthRefresh: true,
      });
    }
  }

  async requestData<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const envelope = await this.request<ApiSuccessEnvelope<T>>(path, options);
    return envelope.data;
  }

  get<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: "GET" });
  }

  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: "POST", body });
  }

  patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: "PATCH", body });
  }

  delete<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: "DELETE" });
  }
}

export const apiClient = new ApiClient();
