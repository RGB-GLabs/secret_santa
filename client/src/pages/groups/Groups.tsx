import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { Gift, Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { GroupCard } from "@/components/groups/GroupCard";
import { Input } from "@/components/ui/Input";
import { useAuthStore } from "@/stores/authStore";
import { useGroupStore, selectUserGroups } from "@/stores/groupStore";
import type { GroupStatus } from "@/types";
import { cn } from "@/lib/utils";

const STATUS_FILTERS: { value: GroupStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "registration_open", label: "Registration Open" },
  { value: "registration_closed", label: "Registration Closed" },
  { value: "draw_completed", label: "Draw Completed" },
  { value: "exchange_completed", label: "Exchange Completed" },
];

export default function Groups() {
  const user = useAuthStore((s) => s.user);
  const participants = useGroupStore((s) => s.participants);
  const allGroups = useGroupStore(selectUserGroups);
  const loading = useGroupStore((s) => s.loading);
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<GroupStatus | "all">("all");

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allGroups.filter(
      (g) =>
        (status === "all" || g.status === status) &&
        (!q ||
          g.name.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q))
    );
  }, [allGroups, query, status]);

  const countFor = (groupId: string) =>
    participants.filter(
      (p) => p.groupId === groupId && p.registrationStatus !== "left"
    ).length;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-7">
      <PageHeader
        title="My groups"
        subtitle="The exchanges you organize or take part in."
        actions={
          <button
            type="button"
            onClick={() => navigate("/groups/create")}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-wine px-5 text-sm font-medium text-cream shadow-soft transition-colors hover:bg-wine-dark"
          >
            <Plus size={17} aria-hidden="true" />
            Create group
          </button>
        }
      />

      {/* Search + filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-xs">
          <Input
            placeholder="Search groups…"
            icon={<Search size={16} />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search groups"
          />
        </div>
        <div
          className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0"
          role="group"
          aria-label="Filter by status"
        >
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setStatus(filter.value)}
              aria-pressed={status === filter.value}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                status === filter.value
                  ? "border-wine bg-wine text-cream"
                  : "border-beige-dark bg-cream text-charcoal-soft hover:border-wine/50 hover:text-charcoal"
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading groups">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-72 animate-pulse rounded-2xl border border-beige-dark/60 bg-white/40"
            />
          ))}
        </div>
      ) : groups.length === 0 ? (
        query || status !== "all" ? (
          <EmptyState
            icon={<Search size={24} />}
            title="No groups match your filters"
            description="Try a different search term or clear the status filter."
            action={
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setStatus("all");
                }}
                className="text-sm font-medium text-wine hover:underline"
              >
                Clear filters
              </button>
            }
          />
        ) : (
          <EmptyState
            icon={<Gift size={26} />}
            title="No groups yet"
            description="Create your first Secret Santa group — set a budget, pick dates, and invite your people."
            action={
              <button
                type="button"
                onClick={() => navigate("/groups/create")}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-wine px-5 text-sm font-medium text-cream shadow-soft transition-colors hover:bg-wine-dark"
              >
                <Plus size={17} aria-hidden="true" />
                Create your first group
              </button>
            }
          />
        )
      ) : (
        <motion.div layout className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {groups.map((group, i) => (
            <GroupCard
              key={group.id}
              group={group}
              participantCount={countFor(group.id)}
              isAdmin={group.ownerId === user?.id}
              index={i}
            />
          ))}
        </motion.div>
      )}

      {allGroups.length > 0 && (
        <p className="text-sm text-charcoal-soft">
          Showing {groups.length} of {allGroups.length}{" "}
          {allGroups.length === 1 ? "group" : "groups"}
        </p>
      )}
    </div>
  );
}
