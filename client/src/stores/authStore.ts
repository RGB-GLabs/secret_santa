import { create } from "zustand";
import * as authService from "@/services/mock/authService";
import type {
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
  User,
} from "@/types/user";

export type AuthStatus = "idle" | "loading" | "authenticated" | "unauthenticated";

interface AuthState {
  user: User | null;
  status: AuthStatus;
  /** True while the initial session restore is in flight. */
  initializing: boolean;
  /** Hydrate the session from the mock service (call once on app start). */
  initialize: () => Promise<void>;
  register: (input: RegisterInput) => Promise<User>;
  login: (input: LoginInput) => Promise<User>;
  logout: () => void;
  verifyEmail: () => Promise<void>;
  resendVerification: () => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (token: string, newPassword: string) => Promise<void>;
  updateProfile: (input: UpdateProfileInput) => Promise<User>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  status: "idle",
  initializing: true,

  initialize: async () => {
    try {
      const user = await authService.getCurrentUser();
      set({ user, status: user ? "authenticated" : "unauthenticated", initializing: false });
    } catch {
      set({ user: null, status: "unauthenticated", initializing: false });
    }
  },

  register: async (input) => {
    set({ status: "loading" });
    const user = await authService.register(input);
    set({ user, status: "authenticated" });
    return user;
  },

  login: async (input) => {
    set({ status: "loading" });
    const user = await authService.login(input);
    set({ user, status: "authenticated" });
    return user;
  },

  logout: () => {
    authService.logout();
    set({ user: null, status: "unauthenticated" });
  },

  verifyEmail: async () => {
    const current = get().user;
    if (!current) {
      throw new authService.AuthError("not_authenticated", "You need to be signed in.");
    }
    const user = await authService.verifyEmail(current.id);
    set({ user });
  },

  resendVerification: async () => {
    await authService.resendVerificationEmail();
  },

  forgotPassword: async (email) => {
    await authService.forgotPassword(email);
  },

  resetPassword: async (token, newPassword) => {
    await authService.resetPassword(token, newPassword);
  },

  updateProfile: async (input) => {
    const current = get().user;
    if (!current) {
      throw new authService.AuthError("not_authenticated", "You need to be signed in.");
    }
    const user = await authService.updateProfile(current.id, input);
    set({ user });
    return user;
  },

  changePassword: async (currentPassword, newPassword) => {
    const current = get().user;
    if (!current) {
      throw new authService.AuthError("not_authenticated", "You need to be signed in.");
    }
    await authService.changePassword(current.id, currentPassword, newPassword);
  },
}));

/** Convenience selector — true once a user is signed in. */
export const selectIsAuthenticated = (state: AuthState) => state.status === "authenticated";
