import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  Send,
  Smartphone,
} from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { ApiError } from "@/services/api/apiClient";
import {
  clearPendingRegistrationSession,
  getRegistrationPaymentStatus,
  readPendingRegistrationSession,
  resumeRegistrationPayment,
  savePendingRegistrationSession,
  submitRegistrationTransaction,
  type RegistrationPaymentStatus,
  type RegistrationPaymentView,
  type TelebirrPaymentInstructions,
} from "@/services/api/paymentService";
import { toast } from "@/stores/toastStore";

const STATUS_LABELS: Record<RegistrationPaymentStatus, string> = {
  PENDING: "Awaiting Telebirr payment",
  PENDING_VERIFICATION: "Pending admin verification",
  PAID: "Verified & paid",
  REJECTED: "Rejected — resubmit TXN ID",
};

const STATUS_VARIANTS: Record<
  RegistrationPaymentStatus,
  "beige" | "wine" | "forest"
> = {
  PENDING: "beige",
  PENDING_VERIFICATION: "wine",
  PAID: "forest",
  REJECTED: "wine",
};

interface RouterState {
  email?: string;
  payment?: RegistrationPaymentView;
  instructions?: TelebirrPaymentInstructions | null;
}

export default function RegistrationPayment() {
  const location = useLocation();
  const routeState = (location.state as RouterState | null) ?? null;

  const cached = readPendingRegistrationSession();
  const [email, setEmail] = useState(
    routeState?.email ?? cached?.email ?? ""
  );
  const [statusToken, setStatusToken] = useState<string | null>(
    routeState?.payment?.statusToken ?? cached?.statusToken ?? null
  );
  const [payment, setPayment] = useState<RegistrationPaymentView | null>(
    routeState?.payment ?? cached?.payment ?? null
  );
  const [instructions, setInstructions] =
    useState<TelebirrPaymentInstructions | null>(
      routeState?.instructions ?? cached?.instructions ?? null
    );
  const [accountActive, setAccountActive] = useState(false);

  // TXN submission form
  const [transactionId, setTransactionId] = useState(
    payment?.transactionId ?? ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Credential-based resume form (if statusToken not cached)
  const [resumeEmail, setResumeEmail] = useState(email);
  const [resumePassword, setResumePassword] = useState("");
  const [resuming, setResuming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const refreshStatus = useCallback(
    async (silent = false) => {
      if (!statusToken) return;
      if (!silent) setRefreshing(true);
      setErrorMsg(null);
      try {
        const res = await getRegistrationPaymentStatus(statusToken);
        setPayment(res.payment);
        if (res.paymentInstructions) {
          setInstructions(res.paymentInstructions);
        }
        setAccountActive(res.account.isActive);
        if (res.payment.status === "PAID") {
          clearPendingRegistrationSession();
          if (!silent) {
            toast.success(
              "Registration payment verified!",
              "Check your email for your verification link, then sign in."
            );
          }
        } else {
          savePendingRegistrationSession({
            email,
            statusToken,
            payment: res.payment,
            instructions: res.paymentInstructions ?? instructions,
          });
        }
      } catch (err) {
        if (!silent) {
          const msg =
            err instanceof ApiError || err instanceof Error
              ? err.message
              : "Could not refresh payment status.";
          setErrorMsg(msg);
        }
      } finally {
        if (!silent) setRefreshing(false);
      }
    },
    [statusToken, email, instructions]
  );

  useEffect(() => {
    if (statusToken) {
      void refreshStatus(true);
    }
    // Only probe once on mount when token exists
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleResume = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResuming(true);
    try {
      const res = await resumeRegistrationPayment({
        email: resumeEmail.trim(),
        password: resumePassword,
      });
      const token = res.payment.statusToken ?? null;
      setEmail(resumeEmail.trim());
      setStatusToken(token);
      setPayment(res.payment);
      setInstructions(res.paymentInstructions);
      setTransactionId(res.payment.transactionId ?? "");
      if (token) {
        savePendingRegistrationSession({
          email: resumeEmail.trim(),
          statusToken: token,
          payment: res.payment,
          instructions: res.paymentInstructions,
        });
      }
      toast.info("Registration loaded", "Submit or check your Telebirr TXN ID.");
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Could not locate a pending registration for those credentials."
      );
    } finally {
      setResuming(false);
    }
  };

  const handleSubmitTxn = async (e: FormEvent) => {
    e.preventDefault();
    if (!statusToken) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await submitRegistrationTransaction({
        statusToken,
        transactionId,
      });
      setPayment(res.payment);
      setInstructions(res.paymentInstructions);
      setTransactionId(res.payment.transactionId ?? transactionId);
      savePendingRegistrationSession({
        email,
        statusToken,
        payment: res.payment,
        instructions: res.paymentInstructions,
      });
      toast.success(
        "Transaction ID submitted",
        "An administrator will verify your 30 ETB Telebirr transfer shortly."
      );
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Could not submit Telebirr transaction ID."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isPaid = payment?.status === "PAID" || accountActive;

  return (
    <AuthLayout
      title="30 ETB Registration Payment"
      subtitle="Send your one-time registration fee via Telebirr, then submit the transaction ID for admin verification."
    >
      <div className="space-y-5">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-wine/30 bg-wine/10 px-4 py-3 text-sm text-wine"
          >
            {errorMsg}
          </div>
        )}

        {!payment || !statusToken ? (
          <form onSubmit={handleResume} className="space-y-4">
            <div className="rounded-xl border border-beige-dark/60 bg-cream/70 p-4 text-xs leading-relaxed text-charcoal-soft">
              Enter the email and password you registered with to resume your
              30 ETB Telebirr payment or check its verification status.
            </div>
            <Input
              label="Registered email"
              type="email"
              required
              placeholder="you@example.com"
              value={resumeEmail}
              onChange={(e) => setResumeEmail(e.target.value)}
            />
            <PasswordInput
              label="Password"
              required
              placeholder="Your password"
              value={resumePassword}
              onChange={(e) => setResumePassword(e.target.value)}
            />
            <Button type="submit" size="lg" loading={resuming} className="w-full">
              {resuming ? "Loading registration…" : "Load registration payment"}
            </Button>
          </form>
        ) : isPaid ? (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-xl border border-forest/30 bg-forest/10 p-4 text-sm text-forest">
              <CheckCircle2 size={20} className="mt-0.5 shrink-0" />
              <div className="space-y-1">
                <p className="font-semibold">Payment approved & account activated!</p>
                <p className="text-xs leading-relaxed text-charcoal-soft">
                  We emailed a verification link to{" "}
                  <strong className="text-charcoal">{email || "your inbox"}</strong>.
                  Verify your email address, then sign in to join Secret Santa
                  groups.
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2.5">
              <Button
                size="lg"
                className="w-full"
                onClick={() => (window.location.href = "/verify-email")}
                iconRight={<ArrowRight size={16} />}
              >
                Go to email verification
              </Button>
              <Link
                to="/login"
                className="text-center text-sm font-medium text-wine hover:underline"
              >
                Already verified? Sign in
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-beige-dark/60 bg-white/80 px-4 py-3">
              <div>
                <p className="text-xs text-charcoal-soft">
                  Account {email ? `(${email})` : ""}
                </p>
                <p className="text-sm font-semibold text-charcoal">
                  Fee: {payment.amount} {payment.currency} via Telebirr
                </p>
              </div>
              <Badge variant={STATUS_VARIANTS[payment.status]}>
                {STATUS_LABELS[payment.status]}
              </Badge>
            </div>

            {payment.status === "REJECTED" && payment.rejectionReason && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-wine/30 bg-wine/5 p-4 text-sm text-wine"
              >
                <AlertTriangle size={17} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold">Previous submission rejected</p>
                  <p className="mt-0.5 text-xs">
                    {payment.rejectionReason} — please double-check and submit
                    your Telebirr TXN ID below.
                  </p>
                </div>
              </div>
            )}

            {payment.status === "PENDING_VERIFICATION" && (
              <div className="flex items-start gap-2.5 rounded-xl border border-beige-dark bg-beige/40 p-4 text-xs leading-relaxed text-charcoal">
                <Clock size={16} className="mt-0.5 shrink-0 text-wine" />
                <div>
                  Submitted TXN ID{" "}
                  <strong className="font-mono">{payment.transactionId}</strong>.
                  An administrator will verify the transfer in Telebirr and
                  activate your account. You can refresh status below.
                </div>
              </div>
            )}

            {instructions && (
              <div className="space-y-2 rounded-xl border border-beige-dark/70 bg-cream/80 p-4 text-xs leading-relaxed text-charcoal-soft">
                <p className="flex items-center gap-1.5 font-semibold text-charcoal">
                  <Smartphone size={14} className="text-wine" />
                  Manual Telebirr transfer instructions
                </p>
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-beige-dark/50 bg-white/80 p-3 text-xs">
                  <div>
                    <span className="text-charcoal-faint">Recipient name</span>
                    <p className="font-semibold text-charcoal">
                      {instructions.accountName}
                    </p>
                  </div>
                  <div>
                    <span className="text-charcoal-faint">Telebirr number</span>
                    <p className="font-mono font-semibold text-charcoal">
                      {instructions.accountNumber}
                    </p>
                  </div>
                </div>
                <p>{instructions.instructions}</p>
              </div>
            )}

            <form onSubmit={handleSubmitTxn} className="space-y-3">
              <Input
                label="Telebirr transaction ID"
                required
                placeholder="e.g. TCK8472910"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                hint="5–64 letters, numbers, hyphens, or underscores."
              />
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="submit"
                  size="lg"
                  loading={submitting}
                  icon={<Send size={15} />}
                  className="flex-1"
                >
                  {payment.status === "PENDING_VERIFICATION"
                    ? "Update transaction ID"
                    : "Submit Telebirr TXN ID"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  loading={refreshing}
                  icon={<RefreshCw size={15} />}
                  onClick={() => refreshStatus(false)}
                >
                  Refresh
                </Button>
              </div>
            </form>
          </div>
        )}

        <div className="border-t border-beige-dark/50 pt-4 text-center text-xs text-charcoal-soft">
          <Link to="/login" className="font-medium text-wine hover:underline">
            Back to sign in
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
