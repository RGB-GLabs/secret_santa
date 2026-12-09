import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MailOpen, RefreshCw, ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";
import { Button } from "@/components/ui/Button";

export default function VerifyEmail() {
  const user = useAuthStore((s) => s.user);
  const verifyEmail = useAuthStore((s) => s.verifyEmail);
  const resendVerification = useAuthStore((s) => s.resendVerification);
  const navigate = useNavigate();

  const [resending, setResending] = useState(false);
  const [resendCount, setResendCount] = useState(0);

  const handleVerify = async () => {
    try {
      await verifyEmail();
      toast.success("Email verified", "Thanks for confirming your address.");
      navigate("/dashboard");
    } catch {
      // Mock: treat as verified and continue.
      toast.info("Already verified", "This account is already confirmed.");
      navigate("/dashboard");
    }
  };

  const handleResend = async () => {
    setResending(true);
    await resendVerification();
    setResending(false);
    setResendCount((c) => c + 1);
    toast.success(
      "Verification email resent",
      user ? `Another email is on its way to ${user.email}.` : undefined
    );
  };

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
          transition={{ type: "spring", stiffness: 200, damping: 16, delay: 0.15 }}
          className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-beige-dark/60 bg-beige/50 text-wine shadow-soft"
        >
          <MailOpen size={36} strokeWidth={1.4} aria-hidden="true" />
        </motion.span>

        <h1 className="mt-7 font-display text-2xl font-semibold text-charcoal">
          Verify your email
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-charcoal-soft">
          {user ? (
            <>
              One more step, {user.fullName.split(" ")[0]} — in a real build
              we'd ask you to confirm{" "}
              <strong className="text-charcoal">{user.email}</strong>. For this
              mock demo, just continue below.
            </>
          ) : (
            "Confirm your email address to finish setting up your account."
          )}
        </p>

        <div className="mt-8 flex flex-col gap-3">
          <Button size="lg" onClick={handleVerify} iconRight={<ArrowRight size={17} />}>
            Continue
          </Button>
          <Button
            variant="outline"
            loading={resending}
            disabled={resendCount >= 3}
            onClick={handleResend}
            icon={<RefreshCw size={16} />}
          >
            {resendCount >= 3
              ? "Email resent — check your inbox"
              : "Resend verification email"}
          </Button>
        </div>

        <p className="mt-6 text-xs leading-relaxed text-charcoal-faint">
          This is a frontend demonstration — no real email is sent and the
          continue button simply simulates a successful verification.
        </p>
      </motion.div>
    </div>
  );
}
