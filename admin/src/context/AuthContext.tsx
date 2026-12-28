import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  adminLogin,
  adminLogout,
  adminLogoutAll,
  refreshAdminSession,
  type AdminUser,
} from "@/lib/api";

interface AuthContextValue {
  admin: AdminUser | null;
  initializing: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void refreshAdminSession()
      .then((session) => {
        if (cancelled) return;
        if (session && session.user.role === "ADMIN") {
          setAdmin(session.user);
        } else {
          setAdmin(null);
        }
      })
      .finally(() => {
        if (!cancelled) setInitializing(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const user = await adminLogin(email, password);
    setAdmin(user);
  }, []);

  const logout = useCallback(async () => {
    await adminLogout();
    setAdmin(null);
  }, []);

  const logoutAll = useCallback(async () => {
    await adminLogoutAll();
    setAdmin(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ admin, initializing, login, logout, logoutAll }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAdminAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAdminAuth must be used inside AuthProvider");
  }
  return ctx;
}
