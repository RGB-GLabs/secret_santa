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
import { Select } from "@/components/ui/Select";
import { ApiError } from "@/services/api/apiClient";
import {
  clearPendingRegistrationSession,
  getRegistrationPaymentStatus,
  readPendingRegistrationSession,
  resumeRegistrationPayment,
  savePendingRegistrationSession,
  submitRegistrationTransaction,
  type PaymentInstructions,
  type RegistrationPaymentStatus,
  type RegistrationPaymentView,
} from "@/services/api/paymentService";
import type { PaymentMethod } from "@/types";
import { toast } from "@/stores/toastStore";

const STATUS_LABELS: Record<RegistrationPaymentStatus, string> = {
  PENDING: "Awaiting payment",
  PENDING_VERIFICATION: "Verifying with Verify.ET",
  PAID: "Verified & paid",
  REJECTED: "Verification failed — resubmit",
};

const STATUS_VARIANTS: Record<RegistrationPaymentStatus, "beige" | "wine" | "forest"> = {
  PENDING: "beige",
  PENDING_VERIFICATION: "wine",
  PAID: "forest",
  REJECTED: "wine",
};

const METHOD_LABELS: Record<PaymentMethod, string> = {
  telebirr: "Telebirr",
  cbe: "CBE",
};

function normalizeMethod(value: string | null | undefined): PaymentMethod {
  return value === "cbe" ? "cbe" : "telebirr";
}

interface RouterState {
  email?: string;
  payment?: RegistrationPaymentView;
  instructions?: PaymentInstructions | null;
  paymentOptions?: Record<PaymentMethod, PaymentInstructions> | null;
}

export default function RegistrationPayment() {
  const location = useLocation();
  const routeState = (location.state as RouterState | null) ?? null;

  const cached = readPendingRegistrationSession();
  const [email, setEmail] = useState(routeState?.email ?? cached?.email ?? "");
  const [statusToken, setStatusToken] = useState<string | null>(
    routeState?.payment?.statusToken ?? cached?.statusToken ?? null
  );
  const [payment, setPayment] = useState<RegistrationPaymentView | null>(
    routeState?.payment ?? cached?.payment ?? null
  );
  const [instructions, setInstructions] = useState<PaymentInstructions | null>(
    routeState?.instructions ?? cached?.instructions ?? null
  );
  const [paymentOptions, setPaymentOptions] = useState<Record<
    PaymentMethod,
    PaymentInstructions
  > | null>(routeState?.paymentOptions ?? cached?.paymentOptions ?? null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() =>
    normalizeMethod(routeState?.payment?.paymentMethod ?? cached?.payment?.paymentMethod)
  );
  const [accountActive, setAccountActive] = useState(false);

  // Reference submission form
  const [transactionId, setTransactionId] = useState(payment?.transactionId ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Credential-based resume form (if statusToken not cached)
  const [resumeEmail, setResumeEmail] = useState(email);
  const [resumePassword, setResumePassword] = useState("");
  const [resuming, setResuming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeInstructions =
    paymentOptions?.[paymentMethod] ??
    (instructions?.paymentMethod === paymentMethod ? instructions : null);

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
        if (res.paymentOptions) {
          setPaymentOptions(res.paymentOptions);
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
            paymentOptions: res.paymentOptions ?? paymentOptions,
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
    [statusToken, email, instructions, paymentOptions]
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
      setPaymentOptions(res.paymentOptions ?? null);
      setPaymentMethod(normalizeMethod(res.payment.paymentMethod));
      setTransactionId(res.payment.transactionId ?? "");
      if (token) {
        savePendingRegistrationSession({
          email: resumeEmail.trim(),
          statusToken: token,
          payment: res.payment,
          instructions: res.paymentInstructions,
          paymentOptions: res.paymentOptions,
        });
      }
      toast.info(
        "Registration loaded",
        "Choose Telebirr or CBE and submit your payment reference."
      );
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
        paymentMethod,
      });
      setPayment(res.payment);
      setInstructions(res.paymentInstructions);
      if (res.paymentOptions) {
        setPaymentOptions(res.paymentOptions);
      }
      setPaymentMethod(normalizeMethod(res.payment.paymentMethod));
      setTransactionId(res.payment.transactionId ?? transactionId);
      if (res.payment.status === "PAID") {
        clearPendingRegistrationSession();
        toast.success(
          "Payment verified",
          "Verify.ET confirmed your payment and activated your account."
        );
      } else if (res.payment.status === "REJECTED") {
        toast.error(
          "Verification failed",
          res.payment.rejectionReason ??
            "Verify.ET could not verify this payment. Please check the details and resubmit."
        );
      } else {
        toast.info(
          "Payment submitted",
          "Verify.ET is verifying your payment. Refresh shortly, or resubmit if verification was temporarily unavailable."
        );
        savePendingRegistrationSession({
          email,
          statusToken,
          payment: res.payment,
          instructions: res.paymentInstructions,
          paymentOptions: res.paymentOptions,
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Could not submit payment reference."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isPaid = payment?.status === "PAID" || accountActive;
  const methodLabel = METHOD_LABELS[paymentMethod];
  const methodNoun = paymentMethod === "cbe" ? "reference" : "transaction ID";

  return (
    <AuthLayout
      title="30 ETB Registration Payment"
      subtitle="Choose Telebirr or CBE and submit your payment reference. Verify.ET confirms the 30 ETB registration fee automatically."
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
              Enter the email and password you registered with to resume your 30 ETB registration
              payment or check its Verify.ET verification status.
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
                <p className="font-semibold">Payment verified & account activated!</p>
                <p className="text-xs leading-relaxed text-charcoal-soft">
                  We emailed a verification link to{" "}
                  <strong className="text-charcoal">{email || "your inbox"}</strong>. Verify your
                  email address, then sign in to join Secret Santa groups.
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
                <p className="text-xs text-charcoal-soft">Account {email ? `(${email})` : ""}</p>
                <p className="text-sm font-semibold text-charcoal">
                  Fee: {payment.amount} {payment.currency} via {methodLabel}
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
                    {payment.rejectionReason} — please double-check and submit your payment
                    reference below.
                  </p>
                </div>
              </div>
            )}

            {payment.status === "PENDING_VERIFICATION" && (
              <div className="flex items-start gap-2.5 rounded-xl border border-beige-dark bg-beige/40 p-4 text-xs leading-relaxed text-charcoal">
                <Clock size={16} className="mt-0.5 shrink-0 text-wine" />
                <div>
                  Submitted {methodLabel} reference{" "}
                  <strong className="font-mono">{payment.transactionId}</strong>. Verify.ET is
                  checking the transfer automatically. You can refresh status below; if Verify.ET
                  was temporarily unavailable, resubmit to retry verification.
                </div>
              </div>
            )}

            <Select
              label="Payment method"
              value={paymentMethod}
              options={[
                { value: "telebirr", label: "Telebirr" },
                { value: "cbe", label: "CBE" },
              ]}
              onChange={(e) => {
                const next = normalizeMethod(e.target.value);
                setPaymentMethod(next);
                setErrorMsg(null);
              }}
              hint="Both methods are verified automatically by Verify.ET."
            />

            {activeInstructions && (
              <div className="space-y-2 rounded-xl border border-beige-dark/70 bg-cream/80 p-4 text-xs leading-relaxed text-charcoal-soft">
                <p className="flex items-center gap-1.5 font-semibold text-charcoal">
                  <Smartphone size={14} className="text-wine" />
                  {METHOD_LABELS[activeInstructions.paymentMethod]} transfer instructions
                </p>
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-beige-dark/50 bg-white/80 p-3 text-xs">
                  <div>
                    <span className="text-charcoal-faint">Recipient name</span>
                    <p className="font-semibold text-charcoal">{activeInstructions.accountName}</p>
                  </div>
                  <div>
                    <span className="text-charcoal-faint">
                      {activeInstructions.paymentMethod === "cbe"
                        ? "CBE account number"
                        : "Telebirr number"}
                    </span>
                    <p className="font-mono font-semibold text-charcoal">
                      {activeInstructions.accountNumber}
                    </p>
                  </div>
                </div>
                <p>{activeInstructions.instructions}</p>
              </div>
            )}

            <form onSubmit={handleSubmitTxn} className="space-y-3">
              <Input
                label={`${methodLabel} ${methodNoun}`}
                required
                placeholder={paymentMethod === "cbe" ? "e.g. CBE8472910" : "e.g. TCK8472910"}
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                hint={
                  paymentMethod === "cbe"
                    ? "Enter the CBE transaction reference from your receipt."
                    : "5–64 characters. Letters, numbers, hyphens, or underscores."
                }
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
                    ? "Resubmit to retry verification"
                    : payment.status === "REJECTED"
                    ? "Resubmit for verification"
                    : `Submit ${methodLabel} ${methodNoun}`}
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
