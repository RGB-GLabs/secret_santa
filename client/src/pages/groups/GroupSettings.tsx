import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CalendarClock, Gift, Save, Settings2, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { GroupTabs } from "@/components/groups/GroupTabs";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  Skeleton,
  SkeletonCard,
  SkeletonRegion,
} from "@/components/ui/Skeleton";
import {
  GROUP_AVATARS,
  GroupAvatar,
  normalizeGroupAvatar,
  type GroupAvatarId,
} from "@/components/groups/GroupAvatar";
import type { GroupStatus } from "@/types";
import { useGroupStore } from "@/stores/groupStore";
import { toast } from "@/stores/toastStore";
import { fromDateTimeInputValue, toDateTimeLocalInputValue } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useGroupContext } from "./useGroup";

const EDITABLE_STATUS_OPTIONS: { value: GroupStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "registration_open", label: "Registration Open" },
  { value: "registration_closed", label: "Registration Closed" },
];

export default function GroupSettings() {
  const { group, isAdmin, loading, notFound, membership } = useGroupContext();
  const updateGroup = useGroupStore((s) => s.updateGroup);
  const deleteGroup = useGroupStore((s) => s.deleteGroup);
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [avatar, setAvatar] = useState<GroupAvatarId>(GROUP_AVATARS[0].id);
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [registrationDeadline, setRegistrationDeadline] = useState("");
  const [drawDate, setDrawDate] = useState("");
  const [exchangeDate, setExchangeDate] = useState("");
  const [visibility, setVisibility] = useState<"invitation_only" | "public">("invitation_only");
  const [status, setStatus] = useState<GroupStatus>("registration_open");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!group) return;
    setName(group.name);
    setDescription(group.description);
    setAvatar(normalizeGroupAvatar(group.avatar));
    setBudgetMin(String(group.budgetMin));
    setBudgetMax(String(group.budgetMax));
    setRegistrationDeadline(toDateTimeLocalInputValue(group.registrationDeadline));
    setDrawDate(toDateTimeLocalInputValue(group.drawDate));
    setExchangeDate(toDateTimeLocalInputValue(group.exchangeDate));
    setVisibility(group.visibility);
    setStatus(group.status);
  }, [group]);

  if (loading) return <GroupSettingsSkeleton />;

  if (notFound) {
    return (
      <EmptyState
        icon={<Settings2 size={24} />}
        title="Group not found"
        description="This group doesn't exist or you no longer have access to it."
        action={
          <Link to="/groups" className="text-sm font-medium text-wine hover:underline">
            Back to my groups
          </Link>
        }
      />
    );
  }
  if (!group) return null;

  if (!isAdmin) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-7">
        <Link
          to={`/groups/${group.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal-soft transition-colors hover:text-wine"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to group
        </Link>
        <EmptyState
          icon={<Settings2 size={24} />}
          title="Administrator only"
          description="Group settings are managed by the group administrator."
        />
      </div>
    );
  }

  const validate = (): boolean => {
    const next: typeof errors = {};
    if (name.trim().length < 3) next.name = "Group name is required.";
    const min = Number(budgetMin);
    const max = Number(budgetMax);
    if (!Number.isFinite(min) || min <= 0) next.budgetMin = "Enter a valid minimum.";
    if (!Number.isFinite(max) || max <= 0) next.budgetMax = "Enter a valid maximum.";
    if (min > max) next.budgetMin = "Minimum cannot exceed the maximum.";
    if (!registrationDeadline) next.registrationDeadline = "Required.";
    if (!drawDate) next.drawDate = "Required.";
    if (!exchangeDate) next.exchangeDate = "Required.";
    if (
      registrationDeadline &&
      drawDate &&
      new Date(registrationDeadline).getTime() >= new Date(drawDate).getTime()
    ) {
      next.registrationDeadline = "Registration must close before the draw date and time.";
    }
    if (
      drawDate &&
      exchangeDate &&
      new Date(drawDate).getTime() >= new Date(exchangeDate).getTime()
    ) {
      next.drawDate = "Draw date and time must be before the gift exchange.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const isArchived = group.status === "exchange_completed";
  const isStatusLocked = group.status === "draw_completed" || isArchived;
  const statusOptions =
    group.status === "draw_completed"
      ? [...EDITABLE_STATUS_OPTIONS, { value: "draw_completed" as GroupStatus, label: "Draw Completed" }]
      : isArchived
        ? [
            ...EDITABLE_STATUS_OPTIONS,
            { value: "exchange_completed" as GroupStatus, label: "Exchange Completed (Archived)" },
          ]
        : EDITABLE_STATUS_OPTIONS;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (isArchived || !validate()) return;
    setSaving(true);
    try {
      await updateGroup(group.id, {
        name: name.trim(),
        description: description.trim(),
        avatar,
        budgetMin: Number(budgetMin),
        budgetMax: Number(budgetMax),
        registrationDeadline: fromDateTimeInputValue(registrationDeadline, "23:59"),
        drawDate: fromDateTimeInputValue(drawDate, "20:00"),
        exchangeDate: fromDateTimeInputValue(exchangeDate, "15:00"),
        visibility,
        ...(isStatusLocked ? {} : { status }),
      });
      toast.success("Settings saved", `“${name.trim()}” has been updated.`);
    } catch (err) {
      toast.error("Could not save", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    try {
      await deleteGroup(group.id);
      toast.info("Group deleted", `“${group.name}” and its participants were removed.`);
      navigate("/groups");
    } catch (err) {
      toast.error("Could not delete", err instanceof Error ? err.message : "Please try again.");
    }
  };

  return (
    <form onSubmit={save} noValidate className="mx-auto w-full max-w-3xl space-y-7">
      <Link
        to={`/groups/${group.id}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal-soft transition-colors hover:text-wine"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Back to group
      </Link>

      <PageHeader title="Group settings" subtitle="Update the details of your gift exchange." />

      <GroupTabs isAdmin />

      {isArchived && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          This group has been archived and its settings are now read-only.
        </div>
      )}

      <Card>
        <CardBody className="space-y-5 sm:px-8">
          <SectionTitle icon={Gift}>Basics</SectionTitle>
          <Input
            label="Group name"
            required
            value={name}
            error={errors.name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label="Description"
            value={description}
            error={errors.description}
            hint={`${description.length}/300 characters`}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div>
            <p className="mb-2 text-sm font-medium text-charcoal">Group avatar</p>
            <div
              className="grid grid-cols-5 gap-2 sm:grid-cols-10"
              role="radiogroup"
              aria-label="Group avatar"
            >
              {GROUP_AVATARS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={avatar === id}
                  aria-label={label}
                  onClick={() => setAvatar(id)}
                  className={cn(
                    "flex h-11 items-center justify-center overflow-hidden rounded-xl border p-0.5 transition-all",
                    avatar === id
                      ? "scale-105 border-wine bg-wine/10"
                      : "border-beige-dark bg-cream hover:border-charcoal-faint/60"
                  )}
                >
                  <GroupAvatar avatar={id} />
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Minimum budget"
              required
              type="number"
              min={1}
              value={budgetMin}
              error={errors.budgetMin}
              onChange={(e) => setBudgetMin(e.target.value)}
            />
            <Input
              label="Maximum budget"
              required
              type="number"
              min={1}
              value={budgetMax}
              error={errors.budgetMax}
              onChange={(e) => setBudgetMax(e.target.value)}
            />
          </div>
          <Select
            label="Group status"
            value={status}
            options={statusOptions}
            onChange={(e) => setStatus(e.target.value as GroupStatus)}
            hint={
              isStatusLocked
                ? "This exchange has finished — status cannot move backwards."
                : "Closing registration stops new participants from joining."
            }
            disabled={isStatusLocked}
          />
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-5 sm:px-8">
          <SectionTitle icon={CalendarClock}>Important dates & times</SectionTitle>
          <Input
            label="Registration deadline"
            required
            type="datetime-local"
            value={registrationDeadline}
            error={errors.registrationDeadline}
            onChange={(e) => setRegistrationDeadline(e.target.value)}
          />
          <Input
            label="Draw date & time"
            required
            type="datetime-local"
            value={drawDate}
            error={errors.drawDate}
            onChange={(e) => setDrawDate(e.target.value)}
          />
          <Input
            label="Gift exchange date & time"
            required
            type="datetime-local"
            value={exchangeDate}
            error={errors.exchangeDate}
            onChange={(e) => setExchangeDate(e.target.value)}
          />
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-5 sm:px-8">
          <SectionTitle icon={Settings2}>Visibility</SectionTitle>
          <div>
            <p className="mb-2 text-sm font-medium text-charcoal">Group visibility</p>
            <Select
              value={visibility}
              options={[
                { value: "invitation_only", label: "Invitation only" },
                { value: "public", label: "Public discovery (coming soon)" },
              ]}
              onChange={(e) => setVisibility(e.target.value as "invitation_only" | "public")}
            />
          </div>
        </CardBody>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="submit" loading={saving} disabled={isArchived} icon={<Save size={15} />}>
          Save changes
        </Button>
        <Button
          type="button"
          variant="danger"
          icon={<Trash2 size={15} />}
          onClick={() => setConfirmDelete(true)}
        >
          Delete group
        </Button>
      </div>

      {membership && (
        <p className="text-xs text-charcoal-faint">
          You are the administrator of this group — you cannot be removed as a participant.
        </p>
      )}

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={doDelete}
        title="Delete group"
        confirmLabel="Delete permanently"
        destructive
        message={
          <>
            Delete <strong className="text-charcoal">{group.name}</strong>? All participants,
            invitations, and history will be permanently removed. This cannot be undone.
          </>
        }
      />
    </form>
  );
}

function SectionTitle({ icon: Icon, children }: { icon: typeof Gift; children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 border-b border-beige-dark/50 pb-3 font-display text-base font-semibold text-charcoal">
      <Icon size={16} className="text-wine" aria-hidden="true" />
      {children}
    </h2>
  );
}

function GroupSettingsSkeleton() {
  return (
    <SkeletonRegion
      label="Loading group settings"
      className="mx-auto w-full max-w-3xl space-y-7"
    >
      <Skeleton className="h-4 w-28" />
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
      <Skeleton className="h-10 w-full max-w-md rounded-xl" />
      <div className="rounded-2xl border border-beige-dark/60 bg-white/60 p-6 shadow-soft sm:p-8">
        <div className="space-y-5">
          <Skeleton className="h-5 w-24" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-11 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-24 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
              {Array.from({ length: 10 }).map((_, i) => (
                <Skeleton key={i} className="h-11 w-full" />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        </div>
      </div>
      <SkeletonCard lines={3} />
    </SkeletonRegion>
  );
}
