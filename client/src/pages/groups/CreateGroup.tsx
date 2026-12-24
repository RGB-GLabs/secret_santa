import { useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  Gift,
  PartyPopper,
  Settings2,
  Wallet,
} from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Toggle } from "@/components/ui/Toggle";
import { Card, CardBody } from "@/components/ui/Card";
import { GROUP_AVATARS } from "@/types/group";
import type { GroupVisibility, PaymentProvider } from "@/types";
import { useGroupStore } from "@/stores/groupStore";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";
import { formatBudget, formatDate, fromDateTimeInputValue } from "@/lib/format";
import { cn } from "@/lib/utils";

interface WizardForm {
  name: string;
  description: string;
  avatar: string;
  budgetMin: string;
  budgetMax: string;
  registrationDeadline: string; // yyyy-mm-dd
  drawDate: string;
  exchangeDate: string;
  paymentRequired: boolean;
  participationFee: string;
  paymentProvider: PaymentProvider | null;
  visibility: GroupVisibility;
}

const INITIAL: WizardForm = {
  name: "",
  description: "",
  avatar: GROUP_AVATARS[0],
  budgetMin: "300",
  budgetMax: "1000",
  registrationDeadline: "",
  drawDate: "",
  exchangeDate: "",
  paymentRequired: false,
  participationFee: "50",
  paymentProvider: "telebirr",
  visibility: "invitation_only",
};

const STEPS = [
  { title: "Basic information", icon: Gift },
  { title: "Important dates", icon: CalendarClock },
  { title: "Participation", icon: Wallet },
  { title: "Review & create", icon: PartyPopper },
];

function defaultDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export default function CreateGroup() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<WizardForm>(() => ({
    ...INITIAL,
    registrationDeadline: defaultDate(7),
    drawDate: defaultDate(14),
    exchangeDate: defaultDate(21),
  }));
  const [errors, setErrors] = useState<Partial<Record<keyof WizardForm, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [createdGroupId, setCreatedGroupId] = useState<string | null>(null);

  const createGroup = useGroupStore((s) => s.createGroup);
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();

  const set = <K extends keyof WizardForm>(key: K, value: WizardForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  /* ---------------------------- Validation ---------------------------- */

  const validateStep = (index: number): boolean => {
    const next: typeof errors = {};

    if (index === 0) {
      if (form.name.trim().length < 3) {
        next.name = "Group name is required (at least 3 characters).";
      }
      if (form.description.length > 300) {
        next.description = "Description must be 300 characters or fewer.";
      }
      const min = Number(form.budgetMin);
      const max = Number(form.budgetMax);
      if (!Number.isFinite(min) || min <= 0) {
        next.budgetMin = "Enter a valid minimum budget.";
      }
      if (!Number.isFinite(max) || max <= 0) {
        next.budgetMax = "Enter a valid maximum budget.";
      }
      if (Number.isFinite(min) && Number.isFinite(max) && min > max) {
        next.budgetMin = "Minimum budget cannot exceed the maximum budget.";
      }
    }

    if (index === 1) {
      if (!form.registrationDeadline) {
        next.registrationDeadline = "Registration deadline is required.";
      }
      if (!form.drawDate) {
        next.drawDate = "Draw date is required.";
      }
      if (!form.exchangeDate) {
        next.exchangeDate = "Gift exchange date is required.";
      }
      if (form.registrationDeadline && form.drawDate) {
        const reg = new Date(`${form.registrationDeadline}T23:59:59`).getTime();
        const draw = new Date(`${form.drawDate}T23:59:59`).getTime();
        if (reg >= draw) {
          next.registrationDeadline = "Registration must close before the draw date.";
        }
      }
      if (form.drawDate && form.exchangeDate) {
        const draw = new Date(`${form.drawDate}T23:59:59`).getTime();
        const exchange = new Date(`${form.exchangeDate}T23:59:59`).getTime();
        if (draw > exchange) {
          next.drawDate = "The draw date cannot be after the gift exchange.";
        }
      }
    }

    if (index === 2 && form.paymentRequired) {
      const fee = Number(form.participationFee);
      if (!Number.isFinite(fee) || fee < 1 || fee > 100_000) {
        next.participationFee = "Enter a participation fee between 1 and 100,000 ETB.";
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const next = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const back = () => setStep((s) => Math.max(s - 1, 0));

  /* ------------------------------ Submit ------------------------------ */

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return; // guard against double submission

    // Validate every step before creating.
    for (let i = 0; i < 3; i++) {
      if (!validateStep(i)) {
        setStep(i);
        return;
      }
    }
    if (!user) return;

    setSubmitting(true);
    try {
      const group = await createGroup({
        name: form.name.trim(),
        description: form.description.trim(),
        avatar: form.avatar,
        budgetMin: Number(form.budgetMin),
        budgetMax: Number(form.budgetMax),
        registrationDeadline: fromDateTimeInputValue(form.registrationDeadline, "23:59"),
        drawDate: fromDateTimeInputValue(form.drawDate, "20:00"),
        exchangeDate: fromDateTimeInputValue(form.exchangeDate, "15:00"),
        paymentRequired: form.paymentRequired,
        participationFee: form.paymentRequired ? Number(form.participationFee) : 0,
        paymentProvider: form.paymentRequired ? form.paymentProvider : null,
        visibility: form.visibility,
        status: "registration_open",
      });
      setCreatedGroupId(group.id);
      toast.success(
        "Group created",
        `“${group.name}” is ready — share the invitation with your people.`
      );
    } catch (err) {
      toast.error(
        "Could not create group",
        err instanceof Error ? err.message : "Please try again."
      );
      setSubmitting(false);
    }
  };

  const finish = () => {
    if (createdGroupId) navigate(`/groups/${createdGroupId}`);
  };

  /* ------------------------------- Render ------------------------------ */

  const progress = useMemo(() => ((step + 1) / STEPS.length) * 100, [step]);

  if (createdGroupId) {
    return (
      <div className="mx-auto w-full max-w-lg py-16 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
        >
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-forest/10 text-forest">
            <PartyPopper size={36} aria-hidden="true" />
          </span>
          <h1 className="mt-6 font-display text-3xl font-semibold text-charcoal">
            Your group is ready!
          </h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-charcoal-soft">
            “{form.name}” has been created and you are its administrator. Invite your participants
            and share the joy.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button size="lg" onClick={finish} iconRight={<ArrowRight size={17} />}>
              Go to group
            </Button>
            <ButtonLink to="/groups" variant="outline" size="lg">
              All groups
            </ButtonLink>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto w-full max-w-3xl space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-charcoal sm:text-3xl">
            Create a group
          </h1>
          <p className="mt-1.5 text-sm text-charcoal-soft">
            Four quick steps — your information is kept as you move between steps.
          </p>
        </div>
        <ButtonLink to="/groups" variant="ghost" icon={<ArrowLeft size={15} />}>
          Cancel
        </ButtonLink>
      </div>

      {/* Progress indicator */}
      <div>
        <div className="flex items-center justify-between text-xs font-medium text-charcoal-soft">
          <span>
            Step {step + 1} of {STEPS.length} — {STEPS[step].title}
          </span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-beige"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <motion.div
            className="h-full rounded-full bg-wine"
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.35 }}
          />
        </div>
        <ol className="mt-4 grid grid-cols-4 gap-2">
          {STEPS.map(({ title, icon: Icon }, i) => (
            <li
              key={title}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium",
                i < step && "bg-forest/10 text-forest",
                i === step && "bg-wine/10 text-wine",
                i > step && "bg-beige/40 text-charcoal-faint"
              )}
            >
              {i < step ? (
                <Check size={12} aria-hidden="true" />
              ) : (
                <Icon size={12} aria-hidden="true" />
              )}
              <span className="hidden truncate sm:inline">{title}</span>
            </li>
          ))}
        </ol>
      </div>

      <Card>
        <CardBody className="sm:px-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.25 }}
            >
              {step === 0 && <StepBasics form={form} set={set} errors={errors} />}
              {step === 1 && <StepDates form={form} set={set} errors={errors} />}
              {step === 2 && <StepParticipation form={form} set={set} errors={errors} />}
              {step === 3 && <StepReview form={form} />}
            </motion.div>
          </AnimatePresence>
        </CardBody>
      </Card>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <Button
          type="button"
          variant="outline"
          onClick={back}
          disabled={step === 0}
          icon={<ArrowLeft size={15} />}
        >
          Previous
        </Button>
        {step < STEPS.length - 1 ? (
          <Button type="button" onClick={next} iconRight={<ArrowRight size={15} />}>
            Continue
          </Button>
        ) : (
          <Button type="submit" loading={submitting} icon={<PartyPopper size={16} />}>
            {submitting ? "Creating…" : "Create group"}
          </Button>
        )}
      </div>
    </form>
  );
}

type SetField = <K extends keyof WizardForm>(key: K, value: WizardForm[K]) => void;

/* ------------------------------- Steps -------------------------------- */

function StepBasics({
  form,
  set,
  errors,
}: {
  form: WizardForm;
  set: SetField;
  errors: Partial<Record<keyof WizardForm, string>>;
}) {
  return (
    <div className="space-y-5">
      <Input
        label="Group name"
        required
        placeholder="e.g. Family Gift Exchange 2026"
        value={form.name}
        error={errors.name}
        onChange={(e) => set("name", e.target.value)}
      />
      <Input
        label="Description"
        placeholder="What makes this exchange special? (optional)"
        value={form.description}
        error={errors.description}
        hint={`${form.description.length}/300 characters`}
        onChange={(e) => set("description", e.target.value)}
      />
      <div>
        <p className="mb-2 text-sm font-medium text-charcoal">Group avatar</p>
        <div
          className="grid grid-cols-5 gap-2 sm:grid-cols-10"
          role="radiogroup"
          aria-label="Group avatar"
        >
          {GROUP_AVATARS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              role="radio"
              aria-checked={form.avatar === emoji}
              aria-label={`Avatar ${emoji}`}
              onClick={() => set("avatar", emoji)}
              className={cn(
                "flex h-11 items-center justify-center rounded-xl border text-xl transition-all",
                form.avatar === emoji
                  ? "border-wine bg-wine/10 scale-105"
                  : "border-beige-dark bg-cream hover:border-charcoal-faint/60"
              )}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Minimum budget"
          required
          type="number"
          min={1}
          step={10}
          value={form.budgetMin}
          error={errors.budgetMin}
          onChange={(e) => set("budgetMin", e.target.value)}
        />
        <Input
          label="Maximum budget"
          required
          type="number"
          min={1}
          step={10}
          value={form.budgetMax}
          error={errors.budgetMax}
          onChange={(e) => set("budgetMax", e.target.value)}
        />
      </div>
      <Input
        label="Currency"
        value="ETB — Ethiopian Birr"
        readOnly
        hint="Only ETB is supported in this phase."
        aria-readonly
      />
    </div>
  );
}

function StepDates({
  form,
  set,
  errors,
}: {
  form: WizardForm;
  set: SetField;
  errors: Partial<Record<keyof WizardForm, string>>;
}) {
  return (
    <div className="space-y-5">
      <Input
        label="Registration deadline"
        required
        type="date"
        value={form.registrationDeadline}
        error={errors.registrationDeadline}
        hint="Last day for participants to join."
        onChange={(e) => set("registrationDeadline", e.target.value)}
      />
      <Input
        label="Assignment / draw date"
        required
        type="date"
        value={form.drawDate}
        error={errors.drawDate}
        hint="When Secret Santa assignments are generated (in a later phase)."
        onChange={(e) => set("drawDate", e.target.value)}
      />
      <Input
        label="Gift exchange date"
        required
        type="date"
        value={form.exchangeDate}
        error={errors.exchangeDate}
        hint="The celebration — presents are exchanged."
        onChange={(e) => set("exchangeDate", e.target.value)}
      />
      <div className="rounded-xl border border-beige-dark/60 bg-beige/30 p-4">
        <p className="flex items-start gap-2 text-xs leading-relaxed text-charcoal-soft">
          <CalendarClock size={15} className="mt-0.5 shrink-0 text-wine" aria-hidden="true" />
          Timeline: participants join until{" "}
          <strong className="text-charcoal">
            {form.registrationDeadline ? formatDate(form.registrationDeadline) : "…"}
          </strong>
          , names are drawn on{" "}
          <strong className="text-charcoal">
            {form.drawDate ? formatDate(form.drawDate) : "…"}
          </strong>
          , and gifts are exchanged on{" "}
          <strong className="text-charcoal">
            {form.exchangeDate ? formatDate(form.exchangeDate) : "…"}
          </strong>
          .
        </p>
      </div>
    </div>
  );
}

function StepParticipation({
  form,
  set,
  errors,
}: {
  form: WizardForm;
  set: SetField;
  errors: Partial<Record<keyof WizardForm, string>>;
}) {
  return (
    <div className="space-y-6">
      <Toggle
        checked={form.paymentRequired}
        onChange={(v) => set("paymentRequired", v)}
        label="Require a participation fee"
        description="When enabled, participants pay the fee to complete registration. When disabled, no payment information is collected."
      />

      {form.paymentRequired && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          transition={{ duration: 0.25 }}
          className="space-y-5 overflow-hidden rounded-xl border border-beige-dark/60 bg-beige/30 p-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Participation fee (ETB)"
              required
              type="number"
              min={1}
              value={form.participationFee}
              error={errors.participationFee}
              onChange={(e) => set("participationFee", e.target.value)}
            />
            <Select
              label="Preferred payment method"
              options={[
                { value: "telebirr", label: "Telebirr" },
                { value: "cbe", label: "CBE" },
              ]}
              value={form.paymentProvider ?? "telebirr"}
              onChange={(e) => set("paymentProvider", e.target.value as PaymentProvider)}
              hint="Verify.ET automatically confirms submitted payment references."
            />
          </div>
        </motion.div>
      )}

      <div>
        <p className="mb-2 text-sm font-medium text-charcoal">Group visibility</p>
        <div
          className="grid gap-2.5 sm:grid-cols-2"
          role="radiogroup"
          aria-label="Group visibility"
        >
          <VisibilityOption
            active={form.visibility === "invitation_only"}
            onClick={() => set("visibility", "invitation_only")}
            title="Invitation only"
            description="Participants join with an invitation code you share."
          />
          <VisibilityOption
            active={form.visibility === "public"}
            onClick={() => set("visibility", "public")}
            title="Public discovery"
            description="Listed in public discovery (coming in a later phase)."
          />
        </div>
      </div>
    </div>
  );
}

function VisibilityOption({
  active,
  onClick,
  title,
  description,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  description: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "rounded-xl border p-4 text-left transition-all",
        active
          ? "border-wine bg-wine/5 shadow-soft"
          : "border-beige-dark bg-cream hover:border-charcoal-faint/60"
      )}
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-charcoal">
        {active && <Check size={14} className="text-wine" aria-hidden="true" />}
        {title}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-charcoal-soft">{description}</p>
    </button>
  );
}

function StepReview({ form }: { form: WizardForm }) {
  return (
    <div className="space-y-6">
      <p className="text-sm text-charcoal-soft">
        Almost there — review your group before creating it. You can step back to any section to
        make changes.
      </p>
      <ReviewSection title="Basics" icon={Gift}>
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-beige-dark/60 bg-cream text-xl"
            aria-hidden="true"
          >
            {form.avatar}
          </span>
          <div>
            <p className="text-sm font-semibold text-charcoal">{form.name || "—"}</p>
            <p className="text-xs text-charcoal-soft">{form.description || "No description"}</p>
          </div>
        </div>
        <p className="text-sm text-charcoal-soft">
          Budget:{" "}
          <strong className="text-charcoal">
            {formatBudget(Number(form.budgetMin) || 0, Number(form.budgetMax) || 0)}
          </strong>
        </p>
      </ReviewSection>
      <ReviewSection title="Important dates" icon={CalendarClock}>
        <ul className="space-y-1.5 text-sm text-charcoal-soft">
          <li>
            Registration closes:{" "}
            <strong className="text-charcoal">{formatDate(form.registrationDeadline)}</strong>
          </li>
          <li>
            Draw: <strong className="text-charcoal">{formatDate(form.drawDate)}</strong>
          </li>
          <li>
            Gift exchange:{" "}
            <strong className="text-charcoal">{formatDate(form.exchangeDate)}</strong>
          </li>
        </ul>
      </ReviewSection>
      <ReviewSection title="Participation" icon={Wallet}>
        <p className="text-sm text-charcoal-soft">
          {form.paymentRequired ? (
            <>
              Fee: <strong className="text-charcoal">{form.participationFee} ETB</strong> via{" "}
              <strong className="text-charcoal">
                {form.paymentProvider === "cbe" ? "CBE" : "Telebirr"}
              </strong>{" "}
              (verified automatically by Verify.ET)
            </>
          ) : (
            "No participation fee — joining is free."
          )}
        </p>
        <p className="text-sm text-charcoal-soft">
          Visibility:{" "}
          <strong className="text-charcoal">
            {form.visibility === "invitation_only"
              ? "Invitation only"
              : "Public discovery (coming soon)"}
          </strong>
        </p>
      </ReviewSection>
      <div className="rounded-xl border border-beige-dark/60 bg-beige/30 p-4">
        <p className="flex items-start gap-2 text-xs leading-relaxed text-charcoal-soft">
          <Settings2 size={15} className="mt-0.5 shrink-0 text-wine" aria-hidden="true" />
          You'll be the group administrator and the invitation code will be generated automatically.
        </p>
      </div>
    </div>
  );
}

function ReviewSection({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Gift;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-beige-dark/60 bg-white/50 p-5">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-charcoal">
        <Icon size={15} className="text-wine" aria-hidden="true" />
        {title}
      </h3>
      <div className="mt-3 space-y-2.5">{children}</div>
    </section>
  );
}
