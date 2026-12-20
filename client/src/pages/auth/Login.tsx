import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Mail } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Checkbox } from "@/components/ui/Checkbox";
import { ApiError, USE_MOCK_SERVICES } from "@/services/api/apiClient";
import { AuthError } from "@/services/mock/authService";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";
import { isEmail } from "@/lib/utils";

interface LocationState {
  from?: string;
}

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const login = useAuthStore((s) => s.login);
  const navigate = useNavigate();
  const location = useLocation();

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!isEmail(email)) next.email = "Please enter a valid email address.";
    if (password.length === 0) next.password = "Please enter your password.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    setServerError(null);
    try {
      const user = await login({ email, password, remember });
      toast.success(`Welcome back, ${user.fullName.split(" ")[0]}!`);
      const from = (location.state as LocationState | null)?.from;
      navigate(from && from !== "/login" ? from : "/dashboard");
    } catch (err) {
      if (err instanceof ApiError || err instanceof AuthError) {
        setServerError(err.message);
      } else if (err instanceof Error) {
        setServerError(err.message);
      } else {
        setServerError("Something went wrong. Please try again.");
      }
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to see your groups and your secret assignments."
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {serverError && (
          <div role="alert" className="rounded-xl border border-wine/30 bg-wine/10 px-4 py-3 text-sm text-wine">
            {serverError}
          </div>
        )}

        <Input
          label="Email address"
          required
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          icon={<Mail size={16} />}
          value={email}
          error={errors.email}
          onChange={(e) => {
            setEmail(e.target.value);
            setServerError(null);
          }}
        />

        <PasswordInput
          label="Password"
          required
          placeholder="Your password"
          value={password}
          error={errors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            setServerError(null);
          }}
        />

        <div className="flex items-center justify-between">
          <Checkbox checked={remember} onChange={setRemember} name="remember" label="Remember me" />
          <Link
            to="/forgot-password"
            className="text-sm font-medium text-wine hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" size="lg" loading={submitting} className="w-full">
          {submitting ? "Signing you in…" : "Sign in"}
        </Button>
      </form>

      {USE_MOCK_SERVICES && (
        <div className="mt-6 rounded-xl border border-beige-dark/60 bg-beige/40 px-4 py-3.5">
          <p className="text-xs font-semibold text-charcoal">Development accounts</p>
          <p className="mt-1 text-xs leading-relaxed text-charcoal-soft">
            Participant: <code className="text-wine">emma@example.com</code> / password123
            <br />
            Admin: <code className="text-wine">oliver@example.com</code> / admin1234
          </p>
        </div>
      )}

      <p className="mt-6 text-center text-sm text-charcoal-soft">
        New to Secret Santa?{" "}
        <Link to="/register" className="font-medium text-wine hover:underline">
          Create an account
        </Link>
      </p>
      {!USE_MOCK_SERVICES && (
        <p className="mt-2 text-center text-xs text-charcoal-soft">
          Registered with an unpaid 30 ETB fee?{" "}
          <Link
            to="/register/payment"
            className="font-medium text-forest hover:underline"
          >
            Submit or check Telebirr payment
          </Link>
        </p>
      )}
    </AuthLayout>
  );
}
