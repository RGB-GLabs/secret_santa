import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpDown,
  ListChecks,
  Plus,
  Search,
  Trash2,
  UsersRound,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { GroupTabs } from "@/components/groups/GroupTabs";
import {
  ParticipantFormModal,
  type ParticipantFormValues,
} from "@/components/participants/ParticipantFormModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  Skeleton,
  SkeletonListRow,
  SkeletonRegion,
  SkeletonTable,
} from "@/components/ui/Skeleton";
import { GENDER_LABELS } from "@/types/participant";
import type { Participant } from "@/types";
import { useGroupStore } from "@/stores/groupStore";
import { toast } from "@/stores/toastStore";
import { useGroupContext } from "./useGroup";
import { cn } from "@/lib/utils";

type SortField = "fullName" | "gender" | "joinedAt";
type SortDir = "asc" | "desc";

export default function Participants() {
  const { group, participants, isAdmin, loading, notFound, membership } = useGroupContext();
  const addParticipant = useGroupStore((s) => s.addParticipant);
  const removeParticipant = useGroupStore((s) => s.removeParticipant);

  const [query, setQuery] = useState("");
  const [gender, setGender] = useState("all");
  const [sortField, setSortField] = useState<SortField>("joinedAt");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [page, setPage] = useState(1);
  const perPage = 10;

  const [formOpen, setFormOpen] = useState(false);
  const [removing, setRemoving] = useState<Participant | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = participants.filter((p) => {
      if (q && !p.fullName.toLowerCase().includes(q)) {
        return false;
      }
      if (gender !== "all" && p.gender !== gender) return false;
      return true;
    });
    const dir = sortDir === "asc" ? 1 : -1;
    return rows.sort((a, b) => {
      switch (sortField) {
        case "fullName":
          return a.fullName.localeCompare(b.fullName) * dir;
        case "gender":
          return a.gender.localeCompare(b.gender) * dir;
        default:
          return (new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime()) * dir;
      }
    });
  }, [participants, query, gender, sortField, sortDir]);

  if (loading) return <ParticipantsSkeleton />;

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
    setFormOpen(true);
  };

  const submitForm = async (values: ParticipantFormValues) => {
    setSubmitting(true);
    try {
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
      setFormOpen(false);
    } catch (err) {
      toast.error(
        "Could not add participant",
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
        subtitle={`${participants.length} ${participants.length === 1 ? "person" : "people"} in “${
          group.name
        }”.`}
        actions={
          canManage ? (
            <Button onClick={openAdd} icon={<Plus size={16} />}>
              Add participant
            </Button>
          ) : (
            <Badge variant="beige">
              <UsersRound size={11} aria-hidden="true" />
              View only
            </Badge>
          )
        }
      />

      <GroupTabs isAdmin={isAdmin} />

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="w-full sm:max-w-xs">
          <Input
            placeholder="Search by name…"
            icon={<Search size={16} />}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            aria-label="Search participants"
          />
        </div>
        <div className="w-full sm:w-52">
          <Select
            aria-label="Filter by gender"
            value={gender}
            onChange={(e) => {
              setGender(e.target.value);
              setPage(1);
            }}
            options={[
              { value: "all", label: "All genders" },
              { value: "female", label: "Female" },
              { value: "male", label: "Male" },
            ]}
          />
        </div>
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-2xl border border-beige-dark/60 bg-white/50 shadow-soft lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-beige-dark/60 bg-beige/30 text-xs uppercase tracking-wide text-charcoal-soft">
            <tr>
              <Th
                onClick={() => toggleSort("fullName")}
                active={sortField === "fullName"}
                dir={sortDir}
              >
                Name
              </Th>
              <Th
                onClick={() => toggleSort("gender")}
                active={sortField === "gender"}
                dir={sortDir}
              >
                Gender
              </Th>
              {canManage && <Th className="text-right">Actions</Th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-beige-dark/40">
            {pageRows.map((p) => (
              <tr key={p.id} className="transition-colors hover:bg-beige/20">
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
                  </div>
                </td>
                <td className="px-4 py-3 text-charcoal-soft">{GENDER_LABELS[p.gender]}</td>
                {canManage && (
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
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
                    </div>
                  </td>
                )}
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
            className="flex items-center justify-between gap-3 rounded-2xl border border-beige-dark/60 bg-white/60 p-4 shadow-soft"
          >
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
                <p className="text-xs text-charcoal-soft">{GENDER_LABELS[p.gender]}</p>
              </div>
            </div>
            {canManage && (
              <button
                type="button"
                disabled={p.userId === group.ownerId}
                onClick={() => setRemoving(p)}
                className="rounded-lg p-2 text-wine/70 transition-colors hover:bg-wine/10 hover:text-wine disabled:opacity-30"
                aria-label={`Remove ${p.fullName}`}
              >
                <Trash2 size={16} />
              </button>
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
            Showing {(safePage - 1) * perPage + 1}–{Math.min(safePage * perPage, filtered.length)}{" "}
            of {filtered.length}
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

      {/* Add participant modal */}
      <ParticipantFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={submitForm}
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
            Remove <strong className="text-charcoal">{removing?.fullName}</strong> from “
            {group.name}”? This cannot be undone.
          </>
        }
      />

      {/* Non-admin note */}
      {!canManage && membership && (
        <p className="text-center text-xs text-charcoal-faint">
          You are viewing this group as a participant. Participant management is available to group
          administrators.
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

function ParticipantsSkeleton() {
  return (
    <SkeletonRegion
      label="Loading participants"
      className="mx-auto w-full max-w-6xl space-y-7"
    >
      <Skeleton className="h-4 w-24" />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-10 w-36 rounded-xl" />
      </div>
      <Skeleton className="h-10 w-full max-w-md rounded-xl" />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Skeleton className="h-11 w-full sm:max-w-xs" />
        <Skeleton className="h-11 w-full sm:w-52" />
      </div>
      <SkeletonTable rows={6} columns={3} className="hidden lg:block" />
      <div className="space-y-3 lg:hidden">
        {[0, 1, 2, 3].map((i) => (
          <SkeletonListRow key={i} lines={1} />
        ))}
      </div>
    </SkeletonRegion>
  );
}
