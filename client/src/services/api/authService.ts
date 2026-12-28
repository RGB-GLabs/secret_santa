import {
  apiClient,
  ApiError,
  getAccessToken,
  setAccessToken,
  setCsrfToken,
  USE_MOCK_SERVICES,
} from "@/services/api/apiClient";
import * as mockAuthService from "@/services/mock/authService";
import type { LoginInput, RegisterInput, UpdateProfileInput, User } from "@/types/user";

export interface BackendPublicUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  gender?: string | null;
  profilePicture: string | null;
  role: "USER" | "ADMIN";
  isEmailVerified: boolean;
  createdAt: string;
}

import type { PaymentInstructions, RegistrationPaymentView } from "@/services/api/paymentService";
import type { PaymentMethod } from "@/types";
import {
  clearPendingRegistrationSession,
  savePendingRegistrationSession,
} from "@/services/api/paymentService";

export interface RegisterResponse {
  user: User;
  registrationStatus: "ACTIVE" | "PENDING_PAYMENT";
  requiresVerification: boolean;
  paymentMessage?: string;
  payment?: RegistrationPaymentView;
  paymentInstructions?: PaymentInstructions;
  paymentOptions?: Record<PaymentMethod, PaymentInstructions>;
}

export function mapBackendUser(backend: BackendPublicUser): User {
  const gender =
    backend.gender === "MALE"
      ? "male"
      : backend.gender === "FEMALE"
      ? "female"
      : "undisclosed";
  return {
    id: backend.id,
    fullName: `${backend.firstName} ${backend.lastName}`.trim(),
    email: backend.email,
    role: backend.role === "ADMIN" ? "admin" : "participant",
    emailVerified: backend.isEmailVerified,
    gender,
    avatarUrl: backend.profilePicture,
    createdAt: backend.createdAt,
  };
}

function splitFullName(fullName: string): {
  firstName: string;
  lastName: string;
} {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] ?? "User";
  const lastName = parts.slice(1).join(" ") || firstName;
  return { firstName, lastName };
}

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function register(input: RegisterInput): Promise<RegisterResponse> {
  if (USE_MOCK_SERVICES) {
    const user = await mockAuthService.register(input);
    return {
      user,
      registrationStatus: "ACTIVE",
      requiresVerification: true,
    };
  }

  const { firstName, lastName } = splitFullName(input.fullName);
  const data = await apiClient.requestData<{
    user: BackendPublicUser;
    registrationStatus?: "ACTIVE" | "PENDING_PAYMENT";
    payment?: RegistrationPaymentView;
    paymentInstructions?: PaymentInstructions;
    paymentOptions?: Record<PaymentMethod, PaymentInstructions>;
  }>("/auth/register", {
    method: "POST",
    body: {
      firstName,
      lastName,
      gender: input.gender === "female" ? "FEMALE" : "MALE",
      email: input.email.trim(),
      password: input.password,
    },
    skipAuthRefresh: true,
  });

  const registrationStatus = data.registrationStatus ?? "ACTIVE";
  const mappedUser = mapBackendUser(data.user);

  if (registrationStatus === "PENDING_PAYMENT" && data.payment) {
    savePendingRegistrationSession({
      email: mappedUser.email,
      statusToken: data.payment.statusToken,
      payment: data.payment,
      instructions: data.paymentInstructions ?? null,
      paymentOptions: data.paymentOptions ?? null,
    });
  } else {
    clearPendingRegistrationSession();
  }

  return {
    user: mappedUser,
    registrationStatus,
    requiresVerification: true,
    payment: data.payment,
    paymentInstructions: data.paymentInstructions,
    paymentOptions: data.paymentOptions,
  };
}

export async function login(input: LoginInput): Promise<User> {
  if (USE_MOCK_SERVICES) {
    return mockAuthService.login(input);
  }

  const data = await apiClient.requestData<{
    user: BackendPublicUser;
    accessToken: string;
    csrfToken?: string;
  }>("/auth/login", {
    method: "POST",
    body: {
      email: input.email.trim(),
      password: input.password,
    },
    skipAuthRefresh: true,
  });

  setAccessToken(data.accessToken);
  setCsrfToken(data.csrfToken ?? null);
  return mapBackendUser(data.user);
}

export async function restoreSession(): Promise<User | null> {
  if (USE_MOCK_SERVICES) {
    return mockAuthService.getCurrentUser();
  }

  if (getAccessToken()) {
    try {
      const data = await apiClient.requestData<{ user: BackendPublicUser }>("/users/me");
      return mapBackendUser(data.user);
    } catch {
      setAccessToken(null);
      return null;
    }
  }

  try {
    const data = await apiClient.refreshSession<BackendPublicUser>();
    return mapBackendUser(data.user);
  } catch {
    setAccessToken(null);
    return null;
  }
}

export async function logout(): Promise<void> {
  if (USE_MOCK_SERVICES) {
    mockAuthService.logout();
    return;
  }

  try {
    await apiClient.post("/auth/logout", undefined, {
      csrf: true,
      skipAuthRefresh: true,
    });
  } catch {
    // Even if cookie/network fails, clear client-side session state.
  } finally {
    setAccessToken(null);
    setCsrfToken(null);
  }
}

export async function logoutAll(): Promise<void> {
  if (USE_MOCK_SERVICES) {
    mockAuthService.logout();
    return;
  }

  try {
    await apiClient.post("/auth/logout-all", undefined);
  } finally {
    setAccessToken(null);
    setCsrfToken(null);
  }
}

export async function verifyEmail(token: string, userId?: string): Promise<void> {
  if (USE_MOCK_SERVICES) {
    if (!userId) {
      throw new ApiError(400, "invalid_token", "Verification token is required.");
    }
    await mockAuthService.verifyEmail(userId);
    return;
  }

  await apiClient.post("/auth/verify-email", { token: token.trim() }, { skipAuthRefresh: true });
}

export async function resendVerification(email?: string): Promise<void> {
  if (USE_MOCK_SERVICES) {
    await mockAuthService.resendVerificationEmail();
    return;
  }

  if (!email) {
    throw new ApiError(400, "validation_error", "Please provide your email address.");
  }

  await apiClient.post(
    "/auth/resend-verification",
    { email: email.trim() },
    { skipAuthRefresh: true }
  );
}

export async function forgotPassword(email: string): Promise<void> {
  if (USE_MOCK_SERVICES) {
    await mockAuthService.forgotPassword(email);
    return;
  }

  await apiClient.post("/auth/forgot-password", { email: email.trim() }, { skipAuthRefresh: true });
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  if (USE_MOCK_SERVICES) {
    await mockAuthService.resetPassword(token, newPassword);
    return;
  }

  await apiClient.post(
    "/auth/reset-password",
    { token: token.trim(), password: newPassword },
    { skipAuthRefresh: true }
  );
}

export async function getCurrentUser(): Promise<User | null> {
  if (USE_MOCK_SERVICES) {
    return mockAuthService.getCurrentUser();
  }
  if (!getAccessToken()) {
    return restoreSession();
  }
  const data = await apiClient.requestData<{ user: BackendPublicUser }>("/users/me");
  return mapBackendUser(data.user);
}

export async function updateProfile(userId: string, input: UpdateProfileInput): Promise<User> {
  if (USE_MOCK_SERVICES) {
    return mockAuthService.updateProfile(userId, input);
  }

  const payload: {
    firstName?: string;
    lastName?: string;
    gender?: "MALE" | "FEMALE";
    profilePicture?: string | null;
  } = {};

  if (input.fullName !== undefined) {
    const { firstName, lastName } = splitFullName(input.fullName);
    payload.firstName = firstName;
    payload.lastName = lastName;
  }

  if (input.gender === "female" || input.gender === "male") {
    payload.gender = input.gender === "female" ? "FEMALE" : "MALE";
  }

  if (input.avatarUrl !== undefined) {
    if (input.avatarUrl === null || input.avatarUrl === "") {
      payload.profilePicture = null;
    } else if (isHttpUrl(input.avatarUrl)) {
      payload.profilePicture = input.avatarUrl;
    } else {
      throw new ApiError(
        400,
        "validation_error",
        "Profile picture must be a valid http(s) image URL."
      );
    }
  }

  if (Object.keys(payload).length === 0) {
    const current = await getCurrentUser();
    if (!current) {
      throw new ApiError(401, "not_authenticated", "You need to be signed in.");
    }
    return current;
  }

  const data = await apiClient.requestData<{ user: BackendPublicUser }>("/users/me", {
    method: "PATCH",
    body: payload,
  });
  return mapBackendUser(data.user);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new ApiError(400, "invalid_image", "Could not read the selected image."));
      }
    };
    reader.onerror = () =>
      reject(new ApiError(400, "invalid_image", "Could not read the selected image."));
    reader.readAsDataURL(file);
  });
}

export async function uploadAvatar(file: File): Promise<User> {
  if (USE_MOCK_SERVICES) {
    const current = await mockAuthService.getCurrentUser();
    if (!current) {
      throw new ApiError(401, "not_authenticated", "You need to be signed in.");
    }
    const avatarUrl = await readFileAsDataUrl(file);
    return mockAuthService.updateProfile(current.id, { avatarUrl });
  }

  const formData = new FormData();
  formData.append("avatar", file);

  const data = await apiClient.requestData<{ user: BackendPublicUser }>("/users/me/avatar", {
    method: "POST",
    body: formData,
  });
  return mapBackendUser(data.user);
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (USE_MOCK_SERVICES) {
    await mockAuthService.changePassword(userId, currentPassword, newPassword);
    return;
  }

  await apiClient.patch("/users/me/password", {
    currentPassword,
    newPassword,
  });
  setAccessToken(null);
  setCsrfToken(null);
}
