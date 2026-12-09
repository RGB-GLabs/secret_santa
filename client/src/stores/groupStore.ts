import { create } from "zustand";
import type {
  Activity,
  AddParticipantInput,
  CreateGroupInput,
  CreateInvitationInput,
  Group,
  Invitation,
  Participant,
  UpdateGroupInput,
  UpdateParticipantInput,
} from "@/types";
import * as groupService from "@/services/mock/groupService";
import * as participantService from "@/services/mock/participantService";
import * as invitationService from "@/services/mock/invitationService";
import { useAuthStore } from "@/stores/authStore";

interface GroupState {
  /** All groups visible in the mock database (filtered per user in selectors). */
  groups: Group[];
  participants: Participant[];
  invitations: Invitation[];
  activities: Activity[];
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
}

export const useGroupStore = create<GroupState>((set) => {
  const reload = () => {
    const participants = participantService.getAllParticipants();
    const user = useAuthStore.getState().user;
    set({
      groups: groupService.getGroups(),
      participants,
      invitations: invitationService.getAllInvitations(),
      activities: user ? groupService.getActivitiesForUser(user, 12) : [],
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
    participants: [],
    invitations: [],
    activities: [],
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
  };
});

/* ------------------------------------------------------------------ */
/* Selectors                                                            */
/* ------------------------------------------------------------------ */

export function selectUserGroups(state: GroupState): Group[] {
  const user = useAuthStore.getState().user;
  if (!user) return [];
  const memberOf = new Set(
    state.participants
      .filter((p) => p.userId === user.id && p.registrationStatus !== "left")
      .map((p) => p.groupId)
  );
  return state.groups.filter((g) => g.ownerId === user.id || memberOf.has(g.id));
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
