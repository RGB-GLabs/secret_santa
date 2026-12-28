import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { MailOpen, RefreshCw, ArrowRight, CheckCircle2, AlertTriangle } from "lucide-react";
import { motion } from "motion/react";
import { USE_MOCK_SERVICES } from "@/services/api/apiClient";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

// Single-flight token verification prevents React StrictMode double-mount from
// consuming a one-time token on mount #1 and receiving 400 on mount #2.
const verifyInFlight = new Map<string, Promise<void>>();

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const tokenFromUrl = params.get("token")?.trim() ?? "";

  const user = useAuthStore((s) => s.user);
  const pendingEmail = useAuthStore((s) => s.pendingVerificationEmail);
  const pendingStatus = useAuthStore((s) => s.pendingRegistrationStatus);
  const verifyEmail = useAuthStore((s) => s.verifyEmail);
  const resendVerification = useAuthStore((s) => s.resendVerification);
  const navigate = useNavigate();

  const [emailInput, setEmailInput] = useState(pendingEmail ?? user?.email ?? "");
  const [verifying, setVerifying] = useState(Boolean(tokenFromUrl));
  const [verified, setVerified] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendCount, setResendCount] = useState(0);

  useEffect(() => {
    if (USE_MOCK_SERVICES || !tokenFromUrl) {
      return;
    }

    let cancelled = false;
    setVerifying(true);
    setVerifyError(null);

    let promise = verifyInFlight.get(tokenFromUrl);
    if (!promise) {
      promise = verifyEmail(tokenFromUrl).catch((err) => {
        verifyInFlight.delete(tokenFromUrl);
        throw err;
      });
      verifyInFlight.set(tokenFromUrl, promise);
    }

    promise
      .then(() => {
        if (cancelled) return;
        setVerified(true);
        toast.success("Email verified", "Your email is confirmed. You can sign in now.");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setVerifyError(
          err instanceof Error ? err.message : "This verification link is invalid or has expired."
        );
      })
      .finally(() => {
        if (!cancelled) setVerifying(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tokenFromUrl, verifyEmail]);

  const handleMockContinue = async () => {
    try {
      await verifyEmail();
      toast.success("Email verified", "Thanks for confirming your address.");
      navigate("/dashboard");
    } catch {
      toast.info("Already verified", "This account is already confirmed.");
      navigate("/dashboard");
    }
  };

  const handleResend = async () => {
    const target = emailInput.trim() || pendingEmail || user?.email;
    if (!USE_MOCK_SERVICES && !target) {
      toast.error("Email required", "Enter the email address you registered with.");
      return;
    }

    setResending(true);
    try {
      await resendVerification(target);
      setResendCount((c) => c + 1);
      toast.success(
        "Verification email sent",
        target ? `If an unverified account exists for ${target}, a link has been sent.` : undefined
      );
    } catch (err) {
      toast.error(
        "Could not resend",
        err instanceof Error ? err.message : "Please try again later."
      );
    } finally {
      setResending(false);
    }
  };

  const displayEmail = pendingEmail ?? user?.email;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-5 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md rounded-2xl border border-beige-dark/60 bg-white/70 p-8 text-center shadow-card sm:p-10"
      >
        <motion.span
          initial={{ scale: 0.8, rotate: -6 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{
            type: "spring",
            stiffness: 200,
            damping: 16,
            delay: 0.15,
          }}
          className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-beige-dark/60 bg-beige/50 text-wine shadow-soft"
        >
          {verified ? (
            <CheckCircle2 size={36} strokeWidth={1.5} className="text-forest" aria-hidden="true" />
          ) : verifyError ? (
            <AlertTriangle size={36} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <MailOpen size={36} strokeWidth={1.4} aria-hidden="true" />
          )}
        </motion.span>

        <h1 className="mt-7 font-display text-2xl font-semibold text-charcoal">
          {verified
            ? "Email verified"
            : verifying
            ? "Verifying your email…"
            : verifyError
            ? "Verification failed"
            : "Verify your email"}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-charcoal-soft">
          {verified ? (
            "Your email address has been confirmed. Sign in to access your Secret Santa groups."
          ) : verifying ? (
            "Hang tight while we confirm your verification link."
          ) : verifyError ? (
            verifyError
          ) : USE_MOCK_SERVICES && user ? (
            <>
              One more step, {user.fullName.split(" ")[0]} — in a real build we&apos;d ask you to
              confirm <strong className="text-charcoal">{user.email}</strong>. For this mock demo,
              just continue below.
            </>
          ) : pendingStatus === "PENDING_PAYMENT" ? (
            <>
              Your registration for <strong className="text-charcoal">{displayEmail}</strong> is
              pending the 30 ETB registration payment verification. Once Verify.ET confirms your
              payment, use the verification link emailed to you.
            </>
          ) : displayEmail ? (
            <>
              We sent a verification link to{" "}
              <strong className="text-charcoal">{displayEmail}</strong>. Open the link in your inbox
              to activate your account.
            </>
          ) : (
            "Open the verification link from your inbox, or enter your email below to request a new one."
          )}
        </p>

        <div className="mt-7 flex flex-col gap-3 text-left">
          {verified ? (
            <Button
              size="lg"
              className="w-full"
              onClick={() => navigate("/login")}
              iconRight={<ArrowRight size={17} />}
            >
              Sign in to continue
            </Button>
          ) : USE_MOCK_SERVICES ? (
            <>
              <Button size="lg" onClick={handleMockContinue} iconRight={<ArrowRight size={17} />}>
                Continue
              </Button>
              <Button
                variant="outline"
                loading={resending}
                disabled={resendCount >= 3}
                onClick={handleResend}
                icon={<RefreshCw size={16} />}
              >
                {resendCount >= 3 ? "Email resent — check your inbox" : "Resend verification email"}
              </Button>
            </>
          ) : (
            <>
              {pendingStatus === "PENDING_PAYMENT" && (
                <Link
                  to="/register/payment"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-wine px-5 text-sm font-medium text-cream shadow-soft transition-colors hover:bg-wine-dark"
                >
                  Complete / check 30 ETB payment
                  <ArrowRight size={16} />
                </Link>
              )}
              {!displayEmail && (
                <Input
                  label="Registered email"
                  type="email"
                  placeholder="you@example.com"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                />
              )}
              <Button
                variant="outline"
                loading={resending}
                disabled={verifying || resendCount >= 3}
                onClick={handleResend}
                icon={<RefreshCw size={16} />}
              >
                {resendCount >= 3 ? "Email resent — check your inbox" : "Resend verification email"}
              </Button>
              <Link
                to="/login"
                className="mt-1 block text-center text-sm font-medium text-wine hover:underline"
              >
                Back to sign in
              </Link>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
