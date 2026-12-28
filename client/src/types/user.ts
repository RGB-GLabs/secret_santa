import type { Gender } from "./participant";

export type UserRole = "participant" | "admin";

export interface UserPreferences {
  emailNotifications: boolean;
  drawReminders: boolean;
  anonymousChatAlerts: boolean;
  paymentReminders: boolean;
  hideActivityStatus: boolean;
  strictAnonymousProfile: boolean;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  emailNotifications: true,
  drawReminders: true,
  anonymousChatAlerts: true,
  paymentReminders: true,
  hideActivityStatus: false,
  strictAnonymousProfile: true,
};

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  phone?: string | null;
  gender?: Gender;
  avatarUrl?: string | null;
  preferences?: UserPreferences;
  createdAt: string;
}

export interface UpdateProfileInput {
  fullName?: string;
  email?: string;
  phone?: string | null;
  gender?: Gender;
  avatarUrl?: string | null;
  preferences?: Partial<UserPreferences>;
}

/**
 * Shape of a user record as persisted in localStorage.
 * Passwords are never stored — only a lightweight, non-reversible
 * stand-in hash used by the mock service (development only).
 */
export interface StoredUser extends User {
  passwordHash: string;
}

export interface AuthSession {
  userId: string;
  /** "persistent" survives browser restarts, "session" only page refreshes */
  persistence: "persistent" | "session";
  createdAt: string;
}

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
  gender: "female" | "male";
}

export interface LoginInput {
  email: string;
  password: string;
  remember: boolean;
}
