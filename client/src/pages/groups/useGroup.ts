import { useEffect } from "react";
import { useParams } from "react-router-dom";
import type { Group, Participant } from "@/types";
import { useAuthStore } from "@/stores/authStore";
import { useGroupStore } from "@/stores/groupStore";
import { useGroupStore as store } from "@/stores/groupStore";

export interface GroupContextValue {
  group: Group | null;
  participants: Participant[];
  isAdmin: boolean;
  membership: Participant | null;
  notFound: boolean;
  userId: string | null;
  refresh: () => void;
}

/** Loads the group from the store and keeps it in sync after mutations. */
export function useGroupContext(): GroupContextValue {
  const { groupId } = useParams<{ groupId: string }>();
  const user = useAuthStore((s) => s.user);
  const groups = useGroupStore((s) => s.groups);
  const participants = useGroupStore((s) => s.participants);
  const loading = useGroupStore((s) => s.loading);
  const refresh = store((s) => s.refresh);
  const loadGroupDetails = store((s) => s.loadGroupDetails);

  const group = groups.find((g) => g.id === groupId) ?? null;
  const groupParticipants = participants.filter(
    (p) => p.groupId === groupId && p.registrationStatus !== "left"
  );
  const membership =
    user && group
      ? groupParticipants.find((p) => p.userId === user.id) ?? null
      : null;

  useEffect(() => {
    if (groupId) {
      void loadGroupDetails(groupId);
    } else {
      void refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId]);

  return {
    group,
    participants: groupParticipants,
    isAdmin: !!(group && user && group.ownerId === user.id),
    membership,
    notFound: !loading && !group,
    userId: user?.id ?? null,
    refresh: () => {
      if (groupId) void loadGroupDetails(groupId);
      else void refresh();
    },
  };
}
