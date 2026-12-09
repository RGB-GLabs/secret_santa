export type UserRole = "participant" | "admin";

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  emailVerified: boolean;
  createdAt: string;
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
}

export interface LoginInput {
  email: string;
  password: string;
  remember: boolean;
}
