import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button, ButtonLink } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { ApiError } from "@/services/api/apiClient";
import { AuthError } from "@/services/mock/authService";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";
import { evaluatePassword, cn } from "@/lib/utils";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const resetPassword = useAuthStore((s) => s.resetPassword);
  const navigate = useNavigate();

  const strength = evaluatePassword(password);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (strength.score < 4 || !/[^A-Za-z0-9]/.test(password)) {
      next.password =
        "Password needs 8+ characters, upper, lower, number, and a special character.";
    }
    if (confirmPassword !== password) {
      next.confirm = "Passwords don't match.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    if (!token) {
      setServerError("This reset link is invalid or has expired.");
      return;
    }

    setSubmitting(true);
    setServerError(null);
    try {
      await resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setServerError(
        err instanceof ApiError || err instanceof AuthError || err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <AuthLayout
        title="Password updated"
        subtitle="Your new password is ready to use."
      >
        <div className="space-y-6 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-forest/10 text-forest">
            <CheckCircle2 size={28} aria-hidden="true" />
          </span>
          <p className="text-sm leading-relaxed text-charcoal-soft">
            Your password has been reset successfully. Sign in with your new
            password to get back to your gift exchanges.
          </p>
          <Button
            size="lg"
            className="w-full"
            onClick={() => {
              toast.success("Password reset", "Sign in with your new password.");
              navigate("/login");
            }}
          >
            Back to sign in
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Pick something strong you haven't used before."
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {serverError && (
          <div role="alert" className="rounded-xl border border-wine/30 bg-wine/10 px-4 py-3 text-sm text-wine">
            {serverError}{" "}
            <Link to="/forgot-password" className="font-semibold underline">
              Request a new link
            </Link>
          </div>
        )}

        <PasswordInput
          label="New password"
          required
          autoComplete="new-password"
          placeholder="Your new password"
          value={password}
          error={errors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            setServerError(null);
          }}
        />

        {password && (
          <div aria-live="polite">
            <div className="flex gap-1.5" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={cn(
                    "h-1 flex-1 rounded-full transition-colors duration-300",
                    i < strength.score
                      ? strength.score <= 1
                        ? "bg-wine"
                        : strength.score <= 2
                          ? "bg-beige-dark"
                          : strength.score === 3
                            ? "bg-forest/60"
                            : "bg-forest"
                      : "bg-beige"
                  )}
                />
              ))}
            </div>
            <p className="mt-1.5 text-xs text-charcoal-soft">
              Password strength: <span className="font-medium">{strength.label}</span>
            </p>
          </div>
        )}

        <PasswordInput
          label="Confirm new password"
          required
          autoComplete="new-password"
          placeholder="Repeat your new password"
          value={confirmPassword}
          error={errors.confirm}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />

        <Button type="submit" size="lg" loading={submitting} className="w-full">
          {submitting ? "Updating…" : "Update password"}
        </Button>
      </form>

      <p className="mt-6 text-center">
        <ButtonLink to="/login" variant="ghost" size="sm">
          Back to sign in
        </ButtonLink>
      </p>
    </AuthLayout>
  );
}
