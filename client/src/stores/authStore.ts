import { create } from "zustand";
import {
  onUnauthorizedSession,
  setCsrfToken,
  USE_MOCK_SERVICES,
} from "@/services/api/apiClient";
import * as authService from "@/services/api/authService";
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
  /** Email of a newly registered user awaiting email verification / payment. */
  pendingVerificationEmail: string | null;
  pendingRegistrationStatus: "ACTIVE" | "PENDING_PAYMENT" | null;
  /** True while the initial session restore is in flight. */
  initializing: boolean;
  /** Hydrate the session on app start. */
  initialize: () => Promise<void>;
  register: (input: RegisterInput) => Promise<authService.RegisterResponse>;
  login: (input: LoginInput) => Promise<User>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  verifyEmail: (token?: string) => Promise<void>;
  resendVerification: (email?: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (token: string, newPassword: string) => Promise<void>;
  updateProfile: (input: UpdateProfileInput) => Promise<User>;
  uploadAvatar: (file: File) => Promise<User>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => {
  let initializePromise: Promise<void> | null = null;

  onUnauthorizedSession(() => {
    setCsrfToken(null);
    set({ user: null, status: "unauthenticated" });
  });

  return {
    user: null,
    status: "idle",
    pendingVerificationEmail: null,
    pendingRegistrationStatus: null,
    initializing: true,

    initialize: () => {
      if (!initializePromise) {
        initializePromise = (async () => {
          try {
            const user = await authService.restoreSession();
            set({
              user,
              status: user ? "authenticated" : "unauthenticated",
              initializing: false,
            });
          } catch {
            set({ user: null, status: "unauthenticated", initializing: false });
          } finally {
            initializePromise = null;
          }
        })();
      }
      return initializePromise;
    },

    register: async (input) => {
      set({ status: "loading" });
      try {
        const result = await authService.register(input);
        if (USE_MOCK_SERVICES) {
          set({
            user: result.user,
            status: "authenticated",
            pendingVerificationEmail: result.user.email,
            pendingRegistrationStatus: result.registrationStatus,
          });
        } else {
          set({
            user: null,
            status: "unauthenticated",
            pendingVerificationEmail: result.user.email,
            pendingRegistrationStatus: result.registrationStatus,
          });
        }
        return result;
      } catch (err) {
        set({ status: "unauthenticated" });
        throw err;
      }
    },

    login: async (input) => {
      set({ status: "loading" });
      try {
        const user = await authService.login(input);
        set({
          user,
          status: "authenticated",
          pendingVerificationEmail: null,
          pendingRegistrationStatus: null,
        });
        return user;
      } catch (err) {
        set({ status: "unauthenticated" });
        throw err;
      }
    },

    logout: async () => {
      await authService.logout();
      set({
        user: null,
        status: "unauthenticated",
        pendingVerificationEmail: null,
        pendingRegistrationStatus: null,
      });
    },

    logoutAll: async () => {
      await authService.logoutAll();
      set({
        user: null,
        status: "unauthenticated",
        pendingVerificationEmail: null,
        pendingRegistrationStatus: null,
      });
    },

    verifyEmail: async (token = "") => {
      const current = get().user;
      await authService.verifyEmail(token, current?.id);
      if (current) {
        set({ user: { ...current, emailVerified: true } });
      }
      set({ pendingVerificationEmail: null, pendingRegistrationStatus: null });
    },

    resendVerification: async (email) => {
      const targetEmail =
        email ?? get().pendingVerificationEmail ?? get().user?.email;
      await authService.resendVerification(targetEmail);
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
        throw new Error("You need to be signed in.");
      }
      const user = await authService.updateProfile(current.id, input);
      set({ user });
      return user;
    },

    uploadAvatar: async (file) => {
      const current = get().user;
      if (!current) {
        throw new Error("You need to be signed in.");
      }
      const user = await authService.uploadAvatar(file);
      set({ user });
      return user;
    },

    changePassword: async (currentPassword, newPassword) => {
      const current = get().user;
      if (!current) {
        throw new Error("You need to be signed in.");
      }
      await authService.changePassword(current.id, currentPassword, newPassword);
      if (!USE_MOCK_SERVICES) {
        set({ user: null, status: "unauthenticated" });
      }
    },
  };
});

/** Convenience selector — true once a user is signed in. */
export const selectIsAuthenticated = (state: AuthState) =>
  state.status === "authenticated";
