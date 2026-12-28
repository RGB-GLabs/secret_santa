import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MailCheck, UserRound } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Checkbox } from "@/components/ui/Checkbox";
import { ApiError } from "@/services/api/apiClient";
import { AuthError } from "@/services/mock/authService";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";
import { isEmail, evaluatePassword, cn } from "@/lib/utils";

interface FormState {
  fullName: string;
  email: string;
  gender: "" | "female" | "male";
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

const INITIAL: FormState = {
  fullName: "",
  email: "",
  gender: "",
  password: "",
  confirmPassword: "",
  acceptTerms: false,
};

export default function Register() {
  const [form, setForm] = useState<FormState>(INITIAL);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const register = useAuthStore((s) => s.register);
  const navigate = useNavigate();

  const strength = evaluatePassword(form.password);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setServerError(null);
  };

  const validate = (): boolean => {
    const next: typeof errors = {};
    if (form.fullName.trim().length < 2) {
      next.fullName = "Please enter your full name (at least 2 characters).";
    }
    if (!isEmail(form.email)) {
      next.email = "Please enter a valid email address.";
    }
    if (form.gender !== "female" && form.gender !== "male") {
      next.gender = "Please select your gender (Female or Male).";
    }
    if (form.password.length === 0) {
      next.password = "Please choose a password.";
    } else if (strength.score < 4 || !/[^A-Za-z0-9]/.test(form.password)) {
      next.password =
        "Password needs 8+ characters, upper, lower, number, and a special character.";
    }
    if (form.confirmPassword !== form.password) {
      next.confirmPassword = "Passwords don't match.";
    }
    if (!form.acceptTerms) {
      next.acceptTerms = "You need to accept the terms to continue.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    if (form.gender !== "female" && form.gender !== "male") return;
    setSubmitting(true);
    try {
      const result = await register({
        fullName: form.fullName,
        email: form.email,
        gender: form.gender,
        password: form.password,
      });
      if (result.registrationStatus === "PENDING_PAYMENT") {
        toast.info(
          "Registration created — payment required",
          "Pay 30 ETB via Telebirr and submit your transaction ID to activate your account."
        );
        navigate("/register/payment", {
          state: {
            email: result.user.email,
            payment: result.payment,
            instructions: result.paymentInstructions ?? null,
            paymentOptions: result.paymentOptions ?? null,
          },
        });
      } else {
        toast.success(
          "Account created!",
          "Check your email to verify your address before signing in."
        );
        navigate("/verify-email");
      }
    } catch (err) {
      if (err instanceof ApiError || err instanceof AuthError) {
        setServerError(err.message);
      } else {
        setServerError("Something went wrong. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start your first Secret Santa group in minutes — free, and always will be."
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="rounded-xl border border-wine/30 bg-wine/10 px-4 py-3 text-sm text-wine"
          >
            {serverError}
          </div>
        )}

        <Input
          label="Full name"
          required
          autoComplete="name"
          placeholder="Jane Doe"
          icon={<UserRound size={16} />}
          value={form.fullName}
          error={errors.fullName}
          onChange={(e) => set("fullName", e.target.value)}
        />

        <Input
          label="Email address"
          required
          type="email"
          autoComplete="email"
          placeholder="jane@example.com"
          icon={<MailCheck size={16} />}
          value={form.email}
          error={errors.email}
          onChange={(e) => set("email", e.target.value)}
        />

        <div>
          <p className="mb-1.5 text-sm font-medium text-charcoal">
            Gender <span className="text-wine">*</span>
          </p>
          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Gender">
            {(
              [
                { value: "female", label: "Female" },
                { value: "male", label: "Male" },
              ] as const
            ).map((opt) => {
              const active = form.gender === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => set("gender", opt.value)}
                  className={cn(
                    "flex h-11 items-center justify-center rounded-xl border text-sm font-medium transition-colors",
                    active
                      ? "border-wine bg-wine/10 text-wine shadow-soft"
                      : "border-beige-dark bg-cream text-charcoal hover:border-charcoal-faint/60"
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {errors.gender && (
            <p role="alert" className="mt-1.5 text-xs font-medium text-wine">
              {errors.gender}
            </p>
          )}
        </div>

        <PasswordInput
          label="Password"
          required
          autoComplete="new-password"
          placeholder="Create a strong password"
          value={form.password}
          error={errors.password}
          hint={
            form.password
              ? undefined
              : "At least 8 characters with upper, lower, number, and a special character."
          }
          onChange={(e) => set("password", e.target.value)}
        />

        {form.password && (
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
          label="Confirm password"
          required
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={form.confirmPassword}
          error={errors.confirmPassword}
          onChange={(e) => set("confirmPassword", e.target.value)}
        />

        <Checkbox
          checked={form.acceptTerms}
          onChange={(v) => set("acceptTerms", v)}
          error={errors.acceptTerms}
          name="accept-terms"
          label={
            <>
              I agree to the{" "}
              <Link
                to="/terms-of-service"
                className="font-medium text-wine underline-offset-2 hover:underline"
              >
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link
                to="/privacy-policy"
                className="font-medium text-wine underline-offset-2 hover:underline"
              >
                Privacy Policy
              </Link>
              .
            </>
          }
        />

        <Button type="submit" size="lg" loading={submitting} className="w-full">
          {submitting ? "Creating your account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-charcoal-soft">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-wine hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
