import { create } from "zustand";
import type {
  Activity,
  AddParticipantInput,
  CreateGroupInput,
  CreateInvitationInput,
  DrawRun,
  Group,
  Invitation,
  MatchingPolicy,
  MyAssignmentView,
  Participant,
  UpdateGroupInput,
  UpdateParticipantInput,
} from "@/types";
import * as groupService from "@/services/mock/groupService";
import * as participantService from "@/services/mock/participantService";
import * as invitationService from "@/services/mock/invitationService";
import * as assignmentService from "@/services/mock/assignmentService";
import * as groupApiService from "@/services/api/groupService";
import * as participantApiService from "@/services/api/participantService";
import * as invitationApiService from "@/services/api/invitationService";
import * as drawApiService from "@/services/api/drawService";
import * as assignmentApiService from "@/services/api/assignmentService";
import * as notificationService from "@/services/mock/notificationService";
import { useAuthStore } from "@/stores/authStore";
import { useNotificationStore } from "@/stores/notificationStore";

export type BulkImportInputRow =
  | participantService.BulkImportRowInput
  | participantApiService.BackendImportRow;

export interface BulkImportResult {
  importedCount: number;
  skippedCount: number;
  imported: Participant[];
  skipped: { id: string; reason: string }[];
}

function toBackendImportRow(
  row: BulkImportInputRow,
  index: number
): participantApiService.BackendImportRow {
  if ("firstName" in row) {
    return row;
  }
  const parts = row.name.trim().split(/\s+/);
  const firstName = parts[0] ?? row.name.trim();
  const lastName = parts.slice(1).join(" ") || firstName;
  return {
    rowIndex: index,
    firstName,
    lastName,
    email: row.email ?? `${row.id.toLowerCase()}@placeholder.local`,
    phone: row.phone ?? undefined,
    gender: row.gender,
  };
}

interface GroupState {
  /** All groups visible in the store (filtered per user in selectors). */
  groups: Group[];
  /** Stable cached list of groups the signed-in user owns or participates in. */
  userGroups: Group[];
  participants: Participant[];
  invitations: Invitation[];
  activities: Activity[];
  draws: DrawRun[];
  /** True while the initial load is in flight. */
  loading: boolean;
  /** Latest async error message, for error states. */
  error: string | null;

  /** Reload groups, participants, and invitations from backend or mock storage. */
  refresh: () => Promise<void>;
  /** Fetch a single group's latest details, participants, and invitations. */
  loadGroupDetails: (groupId: string) => Promise<void>;
  initialize: () => Promise<void>;

  createGroup: (input: CreateGroupInput) => Promise<Group>;
  updateGroup: (groupId: string, input: UpdateGroupInput) => Promise<Group>;
  deleteGroup: (groupId: string) => Promise<void>;

  addParticipant: (groupId: string, input: AddParticipantInput) => Promise<Participant>;
  updateParticipant: (
    groupId: string,
    participantRowId: string,
    input: UpdateParticipantInput
  ) => Promise<Participant>;
  removeParticipant: (groupId: string, participantRowId: string) => Promise<void>;
  leaveGroup: (groupId: string) => Promise<void>;
  bulkImport: (
    groupId: string,
    rows: BulkImportInputRow[]
  ) => Promise<BulkImportResult>;
  markPayment: (participantRowId: string, paid: boolean) => Promise<void>;

  createInvitation: (groupId: string, input: CreateInvitationInput) => Promise<Invitation>;
  resendInvitation: (groupId: string, invitationId: string) => Promise<void>;
  revokeInvitation: (groupId: string, invitationId: string) => Promise<void>;
  declineInvitation: (invitationId: string) => Promise<void>;
  acceptInvitation: (code: string) => Promise<{ group: Group }>;

  executeDraw: (
    groupId: string,
    policy?: MatchingPolicy,
    revealAt?: string | null
  ) => Promise<{
    draw: DrawRun;
    participantCount: number;
    crossGenderMatches: number;
    sameGenderMatches: number;
  }>;
  revealAssignment: (groupId: string) => Promise<MyAssignmentView | null>;
}

export const useGroupStore = create<GroupState>((set, get) => {
  const reloadMock = () => {
    const groups = groupService.getGroups();
    const participants = participantService.getAllParticipants();
    const user = useAuthStore.getState().user;
    const memberOf = user
      ? new Set(
          participants
            .filter(
              (p) => p.userId === user.id && p.registrationStatus !== "left"
            )
            .map((p) => p.groupId)
        )
      : new Set<string>();
    const userGroups = user
      ? groups.filter((g) => g.ownerId === user.id || memberOf.has(g.id))
      : [];

    set({
      groups,
      userGroups,
      participants,
      invitations: invitationService.getAllInvitations(),
      activities: user ? groupService.getActivitiesForUser(user, 12) : [],
      draws: assignmentService.getAllDraws(),
      error: null,
    });
  };

  const reload = async () => {
    if (!groupApiService.canUseGroupBackend()) {
      reloadMock();
      return;
    }

    const user = useAuthStore.getState().user;
    const groups = await groupApiService.getGroups();

    const [participantResults, invitationResults] = await Promise.all([
      Promise.allSettled(
        groups.map((g) => participantApiService.getParticipants(g.id, { limit: 100 }))
      ),
      Promise.allSettled(
        groups
          .filter((g) => user && g.ownerId === user.id)
          .map((g) => invitationApiService.getInvitations(g.id))
      ),
    ]);

    const participants = participantResults.flatMap((res) =>
      res.status === "fulfilled" ? res.value : []
    );
    const invitations = invitationResults.flatMap((res) =>
      res.status === "fulfilled" ? res.value : []
    );

    set({
      groups,
      userGroups: groups,
      participants,
      invitations,
      activities: [],
      draws: [],
      error: null,
    });
  };

  const loadGroupDetails = async (groupId: string) => {
    if (!groupApiService.canUseGroupBackend(groupId)) {
      reloadMock();
      return;
    }

    const user = useAuthStore.getState().user;
    const group = await groupApiService.getGroupById(groupId);
    if (!group) {
      set((state) => ({
        groups: state.groups.filter((g) => g.id !== groupId),
        userGroups: state.userGroups.filter((g) => g.id !== groupId),
        participants: state.participants.filter((p) => p.groupId !== groupId),
        invitations: state.invitations.filter((i) => i.groupId !== groupId),
      }));
      return;
    }

    const [groupParticipants, groupInvitations] = await Promise.all([
      participantApiService.getParticipants(groupId, { limit: 100 }).catch(() => []),
      user && group.ownerId === user.id
        ? invitationApiService.getInvitations(groupId).catch(() => [])
        : Promise.resolve([] as Invitation[]),
    ]);

    set((state) => {
      const upsert = (list: Group[]) =>
        list.some((g) => g.id === groupId)
          ? list.map((g) => (g.id === groupId ? group : g))
          : [group, ...list];

      return {
        groups: upsert(state.groups),
        userGroups: upsert(state.userGroups),
        participants: [
          ...state.participants.filter((p) => p.groupId !== groupId),
          ...groupParticipants,
        ],
        invitations: [
          ...state.invitations.filter((i) => i.groupId !== groupId),
          ...groupInvitations,
        ],
        error: null,
      };
    });
  };

  const withUser = () => {
    const user = useAuthStore.getState().user;
    if (!user) throw new Error("You must be signed in.");
    return user;
  };

  const findGroup = (groupId: string): Group => {
    const group = groupService.getGroupById(groupId);
    if (!group) throw new Error("Group not found.");
    return group;
  };

  return {
    groups: [],
    userGroups: [],
    participants: [],
    invitations: [],
    activities: [],
    draws: [],
    loading: true,
    error: null,

    refresh: reload,
    loadGroupDetails,

    initialize: async () => {
      set({ loading: true });
      try {
        await reload();
      } catch (e) {
        set({ error: e instanceof Error ? e.message : "Failed to load data." });
      } finally {
        set({ loading: false });
      }
    },

    createGroup: async (input) => {
      const user = withUser();
      if (groupApiService.canUseGroupBackend()) {
        const group = await groupApiService.createGroup(input);
        await reload();
        return group;
      }
      const group = groupService.createGroup(user, input);
      reloadMock();
      return group;
    },

    updateGroup: async (groupId, input) => {
      const user = withUser();
      if (groupApiService.canUseGroupBackend(groupId)) {
        const group = await groupApiService.updateGroup(groupId, input);
        await loadGroupDetails(groupId);
        return group;
      }
      const group = groupService.updateGroup(groupId, user, input);
      reloadMock();
      return group;
    },

    deleteGroup: async (groupId) => {
      const user = withUser();
      if (groupApiService.canUseGroupBackend(groupId)) {
        await groupApiService.deleteGroup(groupId);
        await reload();
        return;
      }
      groupService.deleteGroup(groupId, user);
      reloadMock();
    },

    addParticipant: async (groupId, input) => {
      const user = withUser();
      if (participantApiService.canUseParticipantBackend(groupId)) {
        const participant = await participantApiService.addParticipant(groupId, input);
        await loadGroupDetails(groupId);
        return participant;
      }
      const group = findGroup(groupId);
      const participant = participantService.addParticipant(user, group, input);
      reloadMock();
      return participant;
    },

    updateParticipant: async (groupId, participantRowId, input) => {
      const user = withUser();
      if (participantApiService.canUseParticipantBackend(groupId)) {
        const participant = await participantApiService.updateParticipant(
          groupId,
          participantRowId,
          input
        );
        await loadGroupDetails(groupId);
        return participant;
      }
      const group = findGroup(groupId);
      const participant = participantService.updateParticipant(
        user,
        group,
        participantRowId,
        input
      );
      reloadMock();
      return participant;
    },

    removeParticipant: async (groupId, participantRowId) => {
      const user = withUser();
      if (participantApiService.canUseParticipantBackend(groupId)) {
        await participantApiService.removeParticipant(groupId, participantRowId);
        await loadGroupDetails(groupId);
        return;
      }
      const group = findGroup(groupId);
      participantService.removeParticipant(user, group, participantRowId);
      reloadMock();
    },

    leaveGroup: async (groupId) => {
      const user = withUser();
      if (participantApiService.canUseParticipantBackend(groupId)) {
        const myParticipant = get().participants.find(
          (p) => p.groupId === groupId && p.userId === user.id
        );
        if (!myParticipant) {
          throw new Error("You are not a member of this group.");
        }
        await participantApiService.updateParticipant(groupId, myParticipant.id, {
          registrationStatus: "left",
        });
        await reload();
        return;
      }
      const membership = groupService.getMembership(user.id, groupId);
      if (!membership) throw new Error("You are not a member of this group.");
      participantService.leaveGroup(membership, findGroup(groupId));
      reloadMock();
    },

    bulkImport: async (groupId, rows) => {
      const user = withUser();
      if (participantApiService.canUseParticipantBackend(groupId)) {
        const backendRows = rows.map((row, index) => toBackendImportRow(row, index));
        const res = await participantApiService.importConfirm(groupId, backendRows);
        await loadGroupDetails(groupId);
        return {
          importedCount: res.imported,
          skippedCount: res.skipped,
          imported: [],
          skipped: [],
        };
      }
      const group = findGroup(groupId);
      const result = participantService.bulkImportParticipants(
        user,
        group,
        rows as participantService.BulkImportRowInput[]
      );
      reloadMock();
      return {
        importedCount: result.imported.length,
        skippedCount: result.skipped.length,
        ...result,
      };
    },

    markPayment: async (participantRowId, paid) => {
      const participant = get().participants.find((p) => p.id === participantRowId);
      if (participant && participantApiService.canUseParticipantBackend(participant.groupId)) {
        await participantApiService.updateParticipant(
          participant.groupId,
          participantRowId,
          { paymentStatus: paid ? "paid" : "pending" }
        );
        await loadGroupDetails(participant.groupId);
        return;
      }
      participantService.markPayment(participantRowId, paid ? "paid" : "pending");
      reloadMock();
    },

    createInvitation: async (groupId, input) => {
      const user = withUser();
      if (invitationApiService.canUseInvitationBackend(groupId)) {
        const invitation = await invitationApiService.createInvitation(groupId, input);
        await loadGroupDetails(groupId);
        return invitation;
      }
      const group = findGroup(groupId);
      const invitation = invitationService.createInvitation(user, group, input);
      reloadMock();
      return invitation;
    },

    resendInvitation: async (groupId, invitationId) => {
      const user = withUser();
      if (invitationApiService.canUseInvitationBackend(groupId)) {
        return;
      }
      invitationService.resendInvitation(user, findGroup(groupId), invitationId);
      reloadMock();
    },

    revokeInvitation: async (groupId, invitationId) => {
      const user = withUser();
      if (invitationApiService.canUseInvitationBackend(groupId)) {
        await invitationApiService.revokeInvitation(groupId, invitationId);
        await loadGroupDetails(groupId);
        return;
      }
      invitationService.revokeInvitation(user, findGroup(groupId), invitationId);
      reloadMock();
    },

    declineInvitation: async (invitationId) => {
      const user = withUser();
      if (invitationApiService.canUseInvitationBackend()) {
        const match = get().invitations.find((i) => i.id === invitationId);
        await invitationApiService.declineInvitation(match?.code ?? invitationId);
        await reload();
        return;
      }
      invitationService.declineInvitation(user, invitationId);
      reloadMock();
    },

    acceptInvitation: async (code) => {
      const user = withUser();
      if (invitationApiService.canUseInvitationBackend()) {
        const inv = await invitationApiService.acceptInvitation(code);
        await reload();
        const group =
          get().groups.find((g) => g.id === inv.groupId) ??
          (await groupApiService.getGroupById(inv.groupId));
        if (!group) {
          throw new Error("Group not found after accepting invitation.");
        }
        return { group };
      }
      const result = invitationService.acceptInvitation(user, code);
      reloadMock();
      return result;
    },

    executeDraw: async (groupId, policy, revealAt) => {
      const user = withUser();

      if (drawApiService.canUseDrawBackend(groupId)) {
        const group = groupService.getGroupById(groupId) ?? { id: groupId };
        const result = await drawApiService.executeDraw(
          user,
          group,
          [],
          policy,
          revealAt
        );
        set((state) => ({
          groups: state.groups.map((g) =>
            g.id === groupId ? { ...g, status: "draw_completed" } : g
          ),
          userGroups: state.userGroups.map((g) =>
            g.id === groupId ? { ...g, status: "draw_completed" } : g
          ),
          draws: [...state.draws.filter((d) => d.groupId !== groupId), result.draw],
        }));
        return result;
      }

      const group = findGroup(groupId);
      const groupParticipants = participantService.getParticipants(groupId);
      const result = assignmentService.executeDraw(
        user,
        group,
        groupParticipants,
        policy
      );

      // Notify every registered participant with a linked user account.
      const userIds = new Set<string>();
      for (const p of groupParticipants) {
        if (
          p.userId &&
          (p.registrationStatus === "registered" ||
            p.registrationStatus === "admin")
        ) {
          userIds.add(p.userId);
        }
      }
      userIds.add(group.ownerId);

      for (const uid of userIds) {
        notificationService.createNotification({
          userId: uid,
          groupId: group.id,
          type: uid === user.id ? "draw_complete" : "assignment_ready",
          title:
            uid === user.id
              ? `Draw complete for ${group.name}`
              : `Your assignment for ${group.name} is ready`,
          message:
            uid === user.id
              ? `${result.participantCount} participants were matched (${result.crossGenderMatches} cross-gender).`
              : `The Secret Santa draw for “${group.name}” is complete. Open your group to reveal your match!`,
          actionUrl: `/groups/${group.id}`,
        });
      }

      reloadMock();
      useNotificationStore.getState().refresh();
      return result;
    },

    revealAssignment: async (groupId) => {
      const user = withUser();
      const revealed = await assignmentApiService.revealMyAssignment(
        user,
        groupId
      );
      if (!drawApiService.canUseDrawBackend(groupId)) {
        reloadMock();
      }
      return revealed;
    },
  };
});

/* ------------------------------------------------------------------ */
/* Selectors                                                            */
/* ------------------------------------------------------------------ */

export function selectUserGroups(state: GroupState): Group[] {
  return state.userGroups;
}

export function selectGroupParticipants(
  state: GroupState,
  groupId: string
): Participant[] {
  return state.participants
    .filter((p) => p.groupId === groupId && p.registrationStatus !== "left")
    .sort(
      (a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime()
    );
}

export function selectUserActivities(state: GroupState): Activity[] {
  return state.activities;
}

export function selectIsAdmin(state: GroupState, groupId: string, userId: string): boolean {
  const group = state.groups.find((g) => g.id === groupId);
  return group?.ownerId === userId;
}
