import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Gift, Lock, Mail, ShieldCheck } from "lucide-react";
import { AdminApiError } from "@/lib/api";
import { useAdminAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const { login } = useAdminAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(
        err instanceof AdminApiError || err instanceof Error
          ? err.message
          : "Unable to sign in."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-beige-dark/70 bg-white/85 p-8 shadow-card">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-wine text-cream shadow-soft">
            <Gift size={22} />
          </span>
          <div>
            <h1 className="font-display text-2xl font-semibold text-charcoal">
              Secret Santa Admin
            </h1>
            <p className="flex items-center gap-1 text-xs font-medium text-forest">
              <ShieldCheck size={13} />
              Telebirr verification & platform monitor
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-wine/30 bg-wine/10 px-4 py-3 text-sm text-wine"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="admin-email"
              className="block text-sm font-medium text-charcoal"
            >
              Administrator email
            </label>
            <div className="relative">
              <Mail
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-faint"
              />
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                placeholder="admin@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 w-full rounded-xl border border-beige-dark bg-cream/60 pl-10 pr-3.5 text-sm text-charcoal placeholder:text-charcoal-faint focus:border-wine focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-password"
              className="block text-sm font-medium text-charcoal"
            >
              Password
            </label>
            <div className="relative">
              <Lock
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-faint"
              />
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-xl border border-beige-dark bg-cream/60 pl-10 pr-10 text-sm text-charcoal placeholder:text-charcoal-faint focus:border-wine focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-faint hover:text-charcoal"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex h-11 w-full items-center justify-center rounded-xl bg-wine px-4 text-sm font-semibold text-cream shadow-soft transition-colors hover:bg-wine-dark disabled:opacity-60"
          >
            {submitting ? "Signing in…" : "Sign in to Admin Portal"}
          </button>
        </form>


      </div>
    </div>
  );
}
