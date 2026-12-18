import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpDown,
  Eye,
  ListChecks,
  Pencil,
  Plus,
  Search,
  Trash2,
  UsersRound,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { PaymentStatusBadge } from "@/components/groups/GroupStatusBadge";
import { GroupTabs } from "@/components/groups/GroupTabs";
import { ParticipantFormModal, type ParticipantFormValues } from "@/components/participants/ParticipantFormModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { BulkUpload } from "@/components/participants/BulkUpload";
import { REGISTRATION_STATUS_LABELS, GENDER_LABELS } from "@/types/participant";
import type { Participant } from "@/types";
import { useGroupStore } from "@/stores/groupStore";
import { toast } from "@/stores/toastStore";
import { formatDate } from "@/lib/format";
import { useGroupContext } from "./useGroup";
import { cn } from "@/lib/utils";

type SortField = "fullName" | "participantId" | "joinedAt" | "gender";
type SortDir = "asc" | "desc";

export default function Participants() {
  const { group, participants, isAdmin, notFound, membership } = useGroupContext();
  const addParticipant = useGroupStore((s) => s.addParticipant);
  const updateParticipant = useGroupStore((s) => s.updateParticipant);
  const removeParticipant = useGroupStore((s) => s.removeParticipant);
  const markPayment = useGroupStore((s) => s.markPayment);

  const [query, setQuery] = useState("");
  const [gender, setGender] = useState("all");
  const [registration, setRegistration] = useState("all");
  const [payment, setPayment] = useState("all");
  const [sortField, setSortField] = useState<SortField>("joinedAt");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [page, setPage] = useState(1);
  const perPage = 10;

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Participant | null>(null);
  const [detail, setDetail] = useState<Participant | null>(null);
  const [removing, setRemoving] = useState<Participant | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (notFound) {
    return (
      <EmptyState
        icon={<UsersRound size={24} />}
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

  const existingIds = participants.map((p) => p.participantId.toUpperCase());

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = participants.filter((p) => {
      if (q && !p.fullName.toLowerCase().includes(q) && !p.participantId.toLowerCase().includes(q)) {
        return false;
      }
      if (gender !== "all" && p.gender !== gender) return false;
      if (registration !== "all" && p.registrationStatus !== registration) return false;
      if (payment !== "all" && p.paymentStatus !== payment) return false;
      return true;
    });
    const dir = sortDir === "asc" ? 1 : -1;
    return rows.sort((a, b) => {
      switch (sortField) {
        case "fullName":
          return a.fullName.localeCompare(b.fullName) * dir;
        case "participantId":
          return a.participantId.localeCompare(b.participantId) * dir;
        case "gender":
          return a.gender.localeCompare(b.gender) * dir;
        default:
          return (
            (new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime()) * dir
          );
      }
    });
  }, [participants, query, gender, registration, payment, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (participant: Participant) => {
    setEditing(participant);
    setFormOpen(true);
  };

  const submitForm = async (values: ParticipantFormValues) => {
    setSubmitting(true);
    try {
      if (editing) {
        await updateParticipant(group.id, editing.id, {
          fullName: values.fullName.trim(),
          participantId: values.participantId.trim().toUpperCase(),
          gender: values.gender,
          email: values.email.trim() || null,
          phone: values.phone.trim() || null,
        });
        toast.success("Participant updated", `${values.fullName}'s details were saved.`);
      } else {
        await addParticipant(group.id, {
          groupId: group.id,
          fullName: values.fullName,
          participantId: values.participantId,
          gender: values.gender,
          email: values.email || null,
          phone: values.phone || null,
          registrationStatus: "pending",
        });
        toast.success("Participant added", `${values.fullName} joined the group roster.`);
      }
      setFormOpen(false);
    } catch (err) {
      toast.error(
        editing ? "Update failed" : "Could not add participant",
        err instanceof Error ? err.message : "Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const confirmRemove = async () => {
    if (!removing) return;
    try {
      await removeParticipant(group.id, removing.id);
      toast.success("Participant removed", `${removing.fullName} is no longer in the group.`);
      setRemoving(null);
    } catch (err) {
      toast.error(
        "Could not remove participant",
        err instanceof Error ? err.message : "Please try again."
      );
      setRemoving(null);
    }
  };

  const canManage = isAdmin;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-7">
      <Link
        to="/groups"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal-soft transition-colors hover:text-wine"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        All groups
      </Link>

      <PageHeader
        title="Participants"
        subtitle={`${participants.length} ${participants.length === 1 ? "person" : "people"} in “${group.name}”.`}
        actions={
          canManage ? (
            <Button onClick={openAdd} icon={<Plus size={16} />}>
              Add participant
            </Button>
          ) : (
            <Badge variant="beige">
              <Eye size={11} aria-hidden="true" />
              View only
            </Badge>
          )
        }
      />

      <GroupTabs isAdmin={isAdmin} />

      {/* Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="w-full lg:max-w-xs">
          <Input
            placeholder="Search by name or ID…"
            icon={<Search size={16} />}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            aria-label="Search participants"
          />
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex lg:flex-1">
          <Select
            aria-label="Filter by gender"
            value={gender}
            onChange={(e) => {
              setGender(e.target.value);
              setPage(1);
            }}
            options={[
              { value: "all", label: "All genders" },
              ...Object.entries(GENDER_LABELS).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
          <Select
            aria-label="Filter by registration status"
            value={registration}
            onChange={(e) => {
              setRegistration(e.target.value);
              setPage(1);
            }}
            options={[
              { value: "all", label: "All registrations" },
              { value: "admin", label: "Administrator" },
              { value: "registered", label: "Registered" },
              { value: "pending", label: "Pending" },
            ]}
          />
          <Select
            aria-label="Filter by payment status"
            value={payment}
            onChange={(e) => {
              setPayment(e.target.value);
              setPage(1);
            }}
            options={[
              { value: "all", label: "All payments" },
              { value: "not_required", label: "Not required" },
              { value: "pending", label: "Pending" },
              { value: "paid", label: "Paid" },
              ...(group.paymentRequired ? [{ value: "waived", label: "Waived" }] : []),
            ]}
          />
        </div>
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-2xl border border-beige-dark/60 bg-white/50 shadow-soft lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-beige-dark/60 bg-beige/30 text-xs uppercase tracking-wide text-charcoal-soft">
            <tr>
              <Th onClick={() => toggleSort("fullName")} active={sortField === "fullName"} dir={sortDir}>
                Name
              </Th>
              <Th onClick={() => toggleSort("participantId")} active={sortField === "participantId"} dir={sortDir}>
                ID
              </Th>
              <Th onClick={() => toggleSort("gender")} active={sortField === "gender"} dir={sortDir}>
                Gender
              </Th>
              <Th>Email</Th>
              <Th>Registration</Th>
              <Th>Payment</Th>
              <Th onClick={() => toggleSort("joinedAt")} active={sortField === "joinedAt"} dir={sortDir}>
                Joined
              </Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-beige-dark/40">
            {pageRows.map((p) => (
              <tr
                key={p.id}
                className="transition-colors hover:bg-beige/20"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                        p.registrationStatus === "admin"
                          ? "bg-wine/15 text-wine"
                          : "bg-forest/10 text-forest"
                      )}
                    >
                      {p.fullName.charAt(0).toUpperCase()}
                    </span>
                    <span className="font-medium text-charcoal">{p.fullName}</span>
                    {p.registrationStatus === "admin" && (
                      <Badge variant="wine">Admin</Badge>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-charcoal-soft">
                  {p.participantId}
                </td>
                <td className="px-4 py-3 text-charcoal-soft">
                  {GENDER_LABELS[p.gender]}
                </td>
                <td className="px-4 py-3 text-charcoal-soft">
                  {p.email ? (
                    <a href={`mailto:${p.email}`} className="hover:text-wine">
                      {p.email}
                    </a>
                  ) : (
                    <span className="text-charcoal-faint">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <Badge
                    variant={
                      p.registrationStatus === "admin"
                        ? "wine"
                        : p.registrationStatus === "registered"
                          ? "forest"
                          : "beige"
                    }
                  >
                    {REGISTRATION_STATUS_LABELS[p.registrationStatus]}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  {group.paymentRequired && p.registrationStatus !== "admin" ? (
                    <div className="flex items-center gap-2">
                      <PaymentStatusBadge status={p.paymentStatus} />
                      {p.paymentStatus === "pending" && canManage && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await markPayment(p.id, true);
                              toast.success("Payment recorded", `${p.fullName} has paid the fee.`);
                            } catch (err) {
                              toast.error(
                                "Payment update failed",
                                err instanceof Error ? err.message : "Please try again."
                              );
                            }
                          }}
                          aria-label={`Mark payment as received for ${p.fullName}`}
                          className="rounded-md p-1 text-forest transition-colors hover:bg-forest/10"
                          title="Mark as paid"
                        >
                          <Wallet size={14} />
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="text-charcoal-faint">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-charcoal-soft">{formatDate(p.joinedAt)}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => setDetail(p)}
                      aria-label={`View details for ${p.fullName}`}
                      className="rounded-md p-1.5 text-charcoal-soft transition-colors hover:bg-beige hover:text-charcoal"
                    >
                      <Eye size={15} />
                    </button>
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          aria-label={`Edit ${p.fullName}`}
                          className="rounded-md p-1.5 text-charcoal-soft transition-colors hover:bg-beige hover:text-charcoal"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          disabled={p.userId === group.ownerId}
                          onClick={() => setRemoving(p)}
                          aria-label={`Remove ${p.fullName}`}
                          title={
                            p.userId === group.ownerId
                              ? "The administrator cannot be removed"
                              : "Remove participant"
                          }
                          className="rounded-md p-1.5 text-wine/70 transition-colors hover:bg-wine/10 hover:text-wine disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <p className="px-4 py-10 text-center text-sm text-charcoal-soft">
            No participants match your filters.
          </p>
        )}
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 lg:hidden">
        {pageRows.map((p) => (
          <div
            key={p.id}
            className="rounded-2xl border border-beige-dark/60 bg-white/60 p-4 shadow-soft"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold",
                    p.registrationStatus === "admin"
                      ? "bg-wine/15 text-wine"
                      : "bg-forest/10 text-forest"
                  )}
                >
                  {p.fullName.charAt(0).toUpperCase()}
                </span>
                <div>
                  <p className="font-medium text-charcoal">{p.fullName}</p>
                  <p className="font-mono text-xs text-charcoal-soft">{p.participantId}</p>
                </div>
              </div>
              <Badge
                variant={
                  p.registrationStatus === "admin"
                    ? "wine"
                    : p.registrationStatus === "registered"
                      ? "forest"
                      : "beige"
                }
              >
                {REGISTRATION_STATUS_LABELS[p.registrationStatus]}
              </Badge>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <div>
                <dt className="text-charcoal-faint">Gender</dt>
                <dd className="text-charcoal-soft">{GENDER_LABELS[p.gender]}</dd>
              </div>
              <div>
                <dt className="text-charcoal-faint">Joined</dt>
                <dd className="text-charcoal-soft">{formatDate(p.joinedAt)}</dd>
              </div>
              <div className="col-span-2 min-w-0">
                <dt className="text-charcoal-faint">Email</dt>
                <dd className="break-all text-charcoal-soft">{p.email ?? "—"}</dd>
              </div>
              {group.paymentRequired && p.registrationStatus !== "admin" && (
                <div className="col-span-2 flex items-center gap-2">
                  <dt className="text-charcoal-faint">Payment:</dt>
                  <dd>
                    <PaymentStatusBadge status={p.paymentStatus} />
                  </dd>
                  {p.paymentStatus === "pending" && canManage && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await markPayment(p.id, true);
                          toast.success("Payment recorded");
                        } catch (err) {
                          toast.error(
                            "Payment update failed",
                            err instanceof Error ? err.message : "Please try again."
                          );
                        }
                      }}
                      className="text-forest underline-offset-2 hover:underline"
                    >
                      Mark paid
                    </button>
                  )}
                </div>
              )}
            </dl>
            {canManage && (
              <div className="mt-3 flex justify-end gap-1 border-t border-beige-dark/40 pt-3">
                <button
                  type="button"
                  onClick={() => setDetail(p)}
                  className="rounded-lg p-2 text-charcoal-soft transition-colors hover:bg-beige"
                  aria-label={`View details for ${p.fullName}`}
                >
                  <Eye size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="rounded-lg p-2 text-charcoal-soft transition-colors hover:bg-beige"
                  aria-label={`Edit ${p.fullName}`}
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  disabled={p.userId === group.ownerId}
                  onClick={() => setRemoving(p)}
                  className="rounded-lg p-2 text-wine/70 transition-colors hover:bg-wine/10 hover:text-wine disabled:opacity-30"
                  aria-label={`Remove ${p.fullName}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            )}
          </div>
        ))}
        {filtered.length === 0 && (
          <EmptyState
            icon={<ListChecks size={22} />}
            title="No participants match"
            description="Try clearing the search or filters."
          />
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between" aria-label="Pagination">
          <p className="text-xs text-charcoal-soft">
            Showing {(safePage - 1) * perPage + 1}–
            {Math.min(safePage * perPage, filtered.length)} of {filtered.length}
          </p>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant="outline"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <span className="flex items-center px-2 text-sm text-charcoal-soft">
              {safePage} / {totalPages}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Detail modal */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.fullName}
        description={detail ? `Participant ${detail.participantId}` : undefined}
      >
        {detail && (
          <dl className="space-y-3 text-sm">
            <DetailRow label="Gender" value={GENDER_LABELS[detail.gender]} />
            <DetailRow label="Email" value={detail.email ?? "—"} />
            <DetailRow label="Phone" value={detail.phone ?? "—"} />
            <DetailRow label="Registration" value={REGISTRATION_STATUS_LABELS[detail.registrationStatus]} />
            <DetailRow label="Payment" value={detail.paymentStatus.replace("_", " ")} />
            <DetailRow label="Joined" value={formatDate(detail.joinedAt)} />
            <DetailRow
              label="Role"
              value={detail.role === "admin" ? "Group administrator" : "Participant"}
            />
          </dl>
        )}
      </Modal>

      {/* Add / edit modal */}
      <ParticipantFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={submitForm}
        editing={editing}
        existingIds={existingIds}
        submitting={submitting}
      />

      {/* Remove confirmation */}
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={confirmRemove}
        title="Remove participant"
        confirmLabel="Remove"
        destructive
        message={
          <>
            Remove <strong className="text-charcoal">{removing?.fullName}</strong> from
            “{group.name}”? This cannot be undone.
          </>
        }
      />

      {/* Bulk upload (admin only) */}
      {canManage && (
        <section aria-label="Bulk upload" className="pt-4">
          <BulkUpload
            group={group}
            existingIds={existingIds}
            onImported={(count) => toast.success(
              "Import complete",
              `${count} participant${count === 1 ? "" : "s"} added to the group.`
            )}
          />
        </section>
      )}

      {/* Non-admin note */}
      {!canManage && membership && (
        <p className="text-center text-xs text-charcoal-faint">
          You are viewing this group as a participant. Participant management is
          available to group administrators.
        </p>
      )}
    </div>
  );
}

function Th({
  children,
  onClick,
  active,
  dir,
  className,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  active?: boolean;
  dir?: SortDir;
  className?: string;
}) {
  return (
    <th scope="col" className={`px-4 py-3 font-semibold ${className ?? ""}`}>
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className={`inline-flex items-center gap-1 uppercase tracking-wide transition-colors hover:text-charcoal ${
            active ? "text-wine" : ""
          }`}
        >
          {children}
          <ArrowUpDown
            size={12}
            className={cn(
              "transition-opacity",
              active ? "opacity-100" : "opacity-30",
              active && dir === "desc" && "rotate-180"
            )}
            aria-hidden="true"
          />
        </button>
      ) : (
        children
      )}
    </th>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-beige-dark/40 pb-2 last:border-0">
      <dt className="text-charcoal-soft">{label}</dt>
      <dd className="text-right font-medium text-charcoal">{value}</dd>
    </div>
  );
}
