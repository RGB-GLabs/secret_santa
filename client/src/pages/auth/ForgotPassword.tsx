import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Mail, MailCheck, ArrowLeft } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { USE_MOCK_SERVICES } from "@/services/api/apiClient";
import { useAuthStore } from "@/stores/authStore";
import { getDevResetToken } from "@/services/mock/authService";
import { isEmail } from "@/lib/utils";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const forgotPassword = useAuthStore((s) => s.forgotPassword);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to send reset link. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your email and we'll get you back into the gift exchange."
    >
      {sent ? (
        <div className="space-y-6 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-forest/10 text-forest">
            <MailCheck size={28} aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-xl font-semibold text-charcoal">
              Check your inbox
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-charcoal-soft">
              {USE_MOCK_SERVICES ? (
                <>
                  If an account exists for <strong>{email}</strong>, a password
                  reset link is on its way. This is a demo, so in this mock
                  build use the link below to continue.
                </>
              ) : (
                <>
                  If an account exists for <strong>{email}</strong>, we&apos;ve
                  emailed you a password reset link. Check your inbox and spam
                  folder.
                </>
              )}
            </p>
          </div>
          {USE_MOCK_SERVICES ? (
            <ButtonLink
              to={`/reset-password${getDevTokenQuery(email)}`}
              size="lg"
              className="w-full"
            >
              Continue to reset password
            </ButtonLink>
          ) : (
            <ButtonLink to="/login" size="lg" className="w-full">
              Back to sign in
            </ButtonLink>
          )}
          <p className="text-sm text-charcoal-soft">
            Wrong address?{" "}
            <button
              type="button"
              onClick={() => {
                setSent(false);
                setEmail("");
              }}
              className="font-medium text-wine hover:underline"
            >
              Try again
            </button>
          </p>
        </div>
      ) : (
        <>
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <Input
              label="Email address"
              required
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              icon={<Mail size={16} />}
              value={email}
              error={error}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
            />
            <Button type="submit" size="lg" loading={submitting} className="w-full">
              {submitting ? "Sending…" : "Send reset link"}
            </Button>
          </form>
          <p className="mt-6 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal-soft transition-colors hover:text-wine"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              Back to sign in
            </Link>
          </p>
        </>
      )}
    </AuthLayout>
  );
}

/**
 * In this mock build, the reset token is created when the "email is sent".
 * We peek at the mock store to hand the user a usable dev link.
 */
function getDevTokenQuery(email: string): string {
  const token = getDevResetToken(email);
  return token ? `?token=${token}` : "";
}
