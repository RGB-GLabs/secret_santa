import type {
  AuthSession,
  LoginInput,
  RegisterInput,
  StoredUser,
  UpdateProfileInput,
  User,
} from "@/types/user";
import { DEFAULT_USER_PREFERENCES } from "@/types/user";

/**
 * Mock authentication service (frontend-only, Phase 1).
 *
 * Simulates a real backend with realistic latency so the UI can exercise
 * loading states. All data lives in localStorage. Passwords are never
 * persisted in plaintext — a trivial stand-in hash is stored instead
 * (development-only; not a security measure).
 */

const USERS_KEY = "ss_mock_users";
const SESSION_KEY = "ss_mock_session";
const RESET_TOKENS_KEY = "ss_mock_reset_tokens";

const SIMULATED_DELAY_MS = 600;

/** Predefined development accounts (documented in README). */
const PREDEFINED_USERS: StoredUser[] = [
  {
    id: "usr-emma-001",
    fullName: "Emma Participant",
    email: "emma@example.com",
    role: "participant",
    emailVerified: true,
    createdAt: "2026-11-20T10:00:00.000Z",
    passwordHash: hashPassword("password123"),
  },
  {
    id: "usr-oliver-002",
    fullName: "Oliver Organizer",
    email: "oliver@example.com",
    role: "admin",
    emailVerified: true,
    createdAt: "2026-11-18T09:00:00.000Z",
    passwordHash: hashPassword("admin1234"),
  },
];

/**
 * Tiny non-crypto hash (djb2 variant) so we never write plaintext
 * passwords to localStorage. Not secure — mock only.
 */
export function hashPassword(password: string): string {
  let hash = 5381;
  for (let i = 0; i < password.length; i++) {
    hash = ((hash << 5) + hash + password.charCodeAt(i)) >>> 0;
  }
  return `mock$${hash.toString(36)}`;
}

function delay(ms = SIMULATED_DELAY_MS): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class AuthError extends Error {
  constructor(
    public code:
      | "invalid_credentials"
      | "email_taken"
      | "user_not_found"
      | "invalid_token"
      | "already_verified"
      | "not_authenticated",
    message: string
  ) {
    super(message);
  }
}

function readJSON<T>(key: string): T | null {
  try {
    const raw =
      window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJSON(key: string, value: unknown, persistent: boolean): void {
  const store = persistent ? window.localStorage : window.sessionStorage;
  store.setItem(key, JSON.stringify(value));
}

function removeKey(key: string): void {
  window.localStorage.removeItem(key);
  window.sessionStorage.removeItem(key);
}

function loadUsers(): StoredUser[] {
  const users = readJSON<StoredUser[]>(USERS_KEY);
  if (users && Array.isArray(users) && users.length > 0) {
    // Ensure the predefined accounts always exist for development.
    const merged = [...users];
    for (const predefined of PREDEFINED_USERS) {
      if (!merged.some((u) => u.email === predefined.email)) {
        merged.push(predefined);
      }
    }
    return merged;
  }
  return [...PREDEFINED_USERS];
}

function saveUsers(users: StoredUser[]): void {
  // Users are always persistent; sessions carry the "remember me" choice.
  writeJSON(USERS_KEY, users, true);
}

function toPublicUser(stored: StoredUser): User {
  const { passwordHash: _passwordHash, ...user } = stored;
  return user;
}

function getSession(): AuthSession | null {
  const session = readJSON<AuthSession>(SESSION_KEY);
  return session && typeof session.userId === "string" ? session : null;
}

function setSession(session: AuthSession | null): void {
  removeKey(SESSION_KEY);
  if (session) {
    writeJSON(SESSION_KEY, session, session.persistence === "persistent");
  }
}

function findUserByEmail(users: StoredUser[], email: string): StoredUser | undefined {
  return users.find(
    (u) => u.email.toLowerCase() === email.trim().toLowerCase()
  );
}

function generateId(): string {
  return `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export async function register(input: RegisterInput): Promise<User> {
  await delay();
  const users = loadUsers();
  if (findUserByEmail(users, input.email)) {
    throw new AuthError("email_taken", "An account with this email already exists.");
  }
  const user: StoredUser = {
    id: generateId(),
    fullName: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    gender: input.gender,
    role: "participant",
    emailVerified: false,
    createdAt: new Date().toISOString(),
    passwordHash: hashPassword(input.password),
  };
  saveUsers([...users, user]);
  setSession({
    userId: user.id,
    persistence: "persistent",
    createdAt: new Date().toISOString(),
  });
  return toPublicUser(user);
}

export async function login(input: LoginInput): Promise<User> {
  await delay();
  const users = loadUsers();
  const user = findUserByEmail(users, input.email);
  if (!user || user.passwordHash !== hashPassword(input.password)) {
    throw new AuthError("invalid_credentials", "Incorrect email or password.");
  }
  setSession({
    userId: user.id,
    persistence: input.remember ? "persistent" : "session",
    createdAt: new Date().toISOString(),
  });
  return toPublicUser(user);
}

export function logout(): void {
  removeKey(SESSION_KEY);
}

export async function getCurrentUser(): Promise<User | null> {
  // Simulate a small network round trip on app bootstrap.
  await delay(250);
  const session = getSession();
  if (!session) return null;
  const users = loadUsers();
  const user = users.find((u) => u.id === session.userId);
  return user ? toPublicUser(user) : null;
}

export async function forgotPassword(email: string): Promise<void> {
  await delay();
  // Always resolves successfully: never reveal whether an email exists.
  const users = loadUsers();
  const user = findUserByEmail(users, email);
  const tokens: Record<string, { email: string; expiresAt: number }> =
    readJSON(RESET_TOKENS_KEY) ?? {};
  if (user) {
    const token = `mock-reset-${Math.random().toString(36).slice(2, 12)}`;
    tokens[token] = { email: user.email, expiresAt: Date.now() + 30 * 60_000 };
    writeJSON(RESET_TOKENS_KEY, tokens, true);
  }
}

export async function resetPassword(
  token: string,
  newPassword: string
): Promise<void> {
  await delay();
  const tokens = readJSON<Record<string, { email: string; expiresAt: number }>>(
    RESET_TOKENS_KEY
  );
  const entry = tokens?.[token];
  if (!entry || entry.expiresAt < Date.now()) {
    throw new AuthError("invalid_token", "This reset link is invalid or has expired.");
  }
  const users = loadUsers();
  const user = findUserByEmail(users, entry.email);
  if (!user) {
    throw new AuthError("user_not_found", "Account not found.");
  }
  user.passwordHash = hashPassword(newPassword);
  saveUsers(users);
  delete tokens[token];
  writeJSON(RESET_TOKENS_KEY, tokens, true);
  removeKey(SESSION_KEY);
}

/**
 * Mock email verification. Accepts the current session user and marks
 * their account as verified. In a real app this would consume a token
 * from an emailed link — Phase 1 keeps it a simulated confirmation.
 */
export async function verifyEmail(userId: string): Promise<User> {
  await delay(400);
  const users = loadUsers();
  const user = users.find((u) => u.id === userId);
  if (!user) {
    throw new AuthError("not_authenticated", "You need to be signed in to verify your email.");
  }
  if (user.emailVerified) {
    throw new AuthError("already_verified", "This email is already verified.");
  }
  user.emailVerified = true;
  saveUsers(users);
  return toPublicUser(user);
}

/** Simulates resending a verification email. */
export async function resendVerificationEmail(): Promise<void> {
  await delay(700);
}

export async function updateProfile(
  userId: string,
  input: UpdateProfileInput
): Promise<User> {
  await delay(350);
  const users = loadUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) {
    throw new AuthError("user_not_found", "Account not found.");
  }

  if (input.email) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const taken = users.some(
      (u) => u.id !== userId && u.email.toLowerCase() === normalizedEmail
    );
    if (taken) {
      throw new AuthError(
        "email_taken",
        "Another account already uses this email address."
      );
    }
  }

  const current = users[idx];
  const updated: StoredUser = {
    ...current,
    fullName: input.fullName !== undefined ? input.fullName.trim() : current.fullName,
    email: input.email !== undefined ? input.email.trim().toLowerCase() : current.email,
    phone: input.phone !== undefined ? input.phone : current.phone,
    gender: input.gender !== undefined ? input.gender : current.gender,
    avatarUrl: input.avatarUrl !== undefined ? input.avatarUrl : current.avatarUrl,
    preferences: input.preferences
      ? {
          ...DEFAULT_USER_PREFERENCES,
          ...current.preferences,
          ...input.preferences,
        }
      : current.preferences,
  };

  users[idx] = updated;
  saveUsers(users);
  return toPublicUser(updated);
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  await delay(400);
  const users = loadUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) {
    throw new AuthError("user_not_found", "Account not found.");
  }
  if (users[idx].passwordHash !== hashPassword(currentPassword)) {
    throw new AuthError("invalid_credentials", "Current password is incorrect.");
  }
  users[idx].passwordHash = hashPassword(newPassword);
  saveUsers(users);
}

/** Development helper: yields a valid reset token for a registered email. */
export function getDevResetToken(email: string): string | null {
  const tokens = readJSON<Record<string, { email: string; expiresAt: number }>>(
    RESET_TOKENS_KEY
  );
  if (!tokens) return null;
  const entry = Object.entries(tokens).find(
    ([, value]) => value.email.toLowerCase() === email.trim().toLowerCase()
  );
  return entry ? entry[0] : null;
}
