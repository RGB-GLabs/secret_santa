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
import * as drawApiService from "@/services/api/drawService";
import * as assignmentApiService from "@/services/api/assignmentService";
import * as notificationService from "@/services/mock/notificationService";
import { useAuthStore } from "@/stores/authStore";
import { useNotificationStore } from "@/stores/notificationStore";

interface GroupState {
  /** All groups visible in the mock database (filtered per user in selectors). */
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

  /** Reload every collection from localStorage. Call after any mutation. */
  refresh: () => void;
  initialize: () => void;

  createGroup: (input: CreateGroupInput) => Group;
  updateGroup: (groupId: string, input: UpdateGroupInput) => Group;
  deleteGroup: (groupId: string) => void;

  addParticipant: (groupId: string, input: AddParticipantInput) => Participant;
  updateParticipant: (
    groupId: string,
    participantRowId: string,
    input: UpdateParticipantInput
  ) => Participant;
  removeParticipant: (groupId: string, participantRowId: string) => void;
  leaveGroup: (groupId: string) => void;
  bulkImport: (
    groupId: string,
    rows: participantService.BulkImportRowInput[]
  ) => { imported: Participant[]; skipped: { id: string; reason: string }[] };
  markPayment: (participantRowId: string, paid: boolean) => void;

  createInvitation: (groupId: string, input: CreateInvitationInput) => Invitation;
  resendInvitation: (groupId: string, invitationId: string) => void;
  revokeInvitation: (groupId: string, invitationId: string) => void;
  declineInvitation: (invitationId: string) => void;
  acceptInvitation: (code: string) => { group: Group };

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

export const useGroupStore = create<GroupState>((set) => {
  const reload = () => {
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

    initialize: () => {
      set({ loading: true });
      try {
        reload();
      } catch (e) {
        set({ error: e instanceof Error ? e.message : "Failed to load data." });
      } finally {
        set({ loading: false });
      }
    },

    createGroup: (input) => {
      const user = withUser();
      const group = groupService.createGroup(user, input);
      reload();
      return group;
    },

    updateGroup: (groupId, input) => {
      const user = withUser();
      const group = groupService.updateGroup(groupId, user, input);
      reload();
      return group;
    },

    deleteGroup: (groupId) => {
      const user = withUser();
      groupService.deleteGroup(groupId, user);
      reload();
    },

    addParticipant: (groupId, input) => {
      const user = withUser();
      const group = findGroup(groupId);
      const participant = participantService.addParticipant(user, group, input);
      reload();
      return participant;
    },

    updateParticipant: (groupId, participantRowId, input) => {
      const user = withUser();
      const group = findGroup(groupId);
      const participant = participantService.updateParticipant(
        user,
        group,
        participantRowId,
        input
      );
      reload();
      return participant;
    },

    removeParticipant: (groupId, participantRowId) => {
      const user = withUser();
      const group = findGroup(groupId);
      participantService.removeParticipant(user, group, participantRowId);
      reload();
    },

    leaveGroup: (groupId) => {
      const user = withUser();
      const membership = groupService.getMembership(user.id, groupId);
      if (!membership) throw new Error("You are not a member of this group.");
      participantService.leaveGroup(membership, findGroup(groupId));
      reload();
    },

    bulkImport: (groupId, rows) => {
      const user = withUser();
      const group = findGroup(groupId);
      const result = participantService.bulkImportParticipants(user, group, rows);
      reload();
      return result;
    },

    markPayment: (participantRowId, paid) => {
      participantService.markPayment(participantRowId, paid ? "paid" : "pending");
      reload();
    },

    createInvitation: (groupId, input) => {
      const user = withUser();
      const group = findGroup(groupId);
      const invitation = invitationService.createInvitation(user, group, input);
      reload();
      return invitation;
    },

    resendInvitation: (groupId, invitationId) => {
      const user = withUser();
      invitationService.resendInvitation(user, findGroup(groupId), invitationId);
      reload();
    },

    revokeInvitation: (groupId, invitationId) => {
      const user = withUser();
      invitationService.revokeInvitation(user, findGroup(groupId), invitationId);
      reload();
    },

    declineInvitation: (invitationId) => {
      const user = withUser();
      invitationService.declineInvitation(user, invitationId);
      reload();
    },

    acceptInvitation: (code) => {
      const user = withUser();
      const result = invitationService.acceptInvitation(user, code);
      reload();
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

      reload();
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
        reload();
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
