import type {
  AddParticipantInput,
  AnonymousChatThread,
  ChatMessage,
  CreateGroupInput,
  CreateInvitationInput,
  CreateNotificationInput,
  DrawHistoryEntry,
  DrawReadiness,
  DrawRun,
  GiftPreferences,
  Group,
  Invitation,
  InvitationValidation,
  MatchingPolicy,
  MyAssignmentView,
  NotificationItem,
  Participant,
  PaymentRecord,
  PaymentSummary,
  SubmitPaymentInput,
  UpdateGroupInput,
  UpdateParticipantInput,
  UpsertGiftPreferencesInput,
} from "@/types";
import type {
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
  User,
} from "@/types/user";

/**
 * Service contracts separating UI/stores from data transport.
 * Mock implementations live in `src/services/mock/*`; HTTP implementations
 * will swap in via `src/services/api/apiClient.ts` after Phase 6.
 */

export interface AuthServiceContract {
  register(input: RegisterInput): Promise<User>;
  login(input: LoginInput): Promise<User>;
  logout(): void;
  getCurrentUser(): Promise<User | null>;
  verifyEmail(userId: string): Promise<User>;
  forgotPassword(email: string): Promise<void>;
  resetPassword(token: string, newPassword: string): Promise<void>;
  updateProfile(userId: string, input: UpdateProfileInput): Promise<User>;
  changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void>;
}

export interface GroupServiceContract {
  getGroups(): Group[];
  getGroupById(groupId: string): Group | null;
  getGroupsForUser(user: User): Group[];
  createGroup(user: User, input: CreateGroupInput): Group;
  updateGroup(groupId: string, actor: User, input: UpdateGroupInput): Group;
  deleteGroup(groupId: string, actor: User): void;
}

export interface ParticipantServiceContract {
  getParticipants(groupId: string): Participant[];
  addParticipant(
    actor: User,
    group: Group,
    input: AddParticipantInput
  ): Participant;
  updateParticipant(
    actor: User,
    group: Group,
    participantRowId: string,
    input: UpdateParticipantInput
  ): Participant;
  removeParticipant(
    actor: User,
    group: Group,
    participantRowId: string
  ): void;
}

export interface InvitationServiceContract {
  getInvitations(groupId: string): Invitation[];
  getInvitationsForUser(user: User): Invitation[];
  validateInvitationCode(user: User, code: string): InvitationValidation;
  createInvitation(
    actor: User,
    group: Group,
    input: CreateInvitationInput
  ): Invitation;
  acceptInvitation(user: User, code: string): { group: Group };
  declineInvitation(user: User, invitationId: string): void;
}

export interface AssignmentServiceContract {
  getDrawReadiness(
    group: Group,
    participants: Participant[],
    policy?: MatchingPolicy
  ): DrawReadiness;
  executeDraw(
    actor: User,
    group: Group,
    participants: Participant[],
    policy?: MatchingPolicy
  ): {
    draw: DrawRun;
    participantCount: number;
    crossGenderMatches: number;
    sameGenderMatches: number;
  };
  getDrawForGroup(groupId: string): DrawRun | null;
  getMyAssignment(user: User, groupId: string): MyAssignmentView | null;
  revealMyAssignment(user: User, groupId: string): MyAssignmentView | null;
  getDrawHistoryForUser(user: User): DrawHistoryEntry[];
}

export interface NotificationServiceContract {
  getNotificationsForUser(userId: string): NotificationItem[];
  createNotification(input: CreateNotificationInput): NotificationItem;
  markNotificationRead(
    userId: string,
    notificationId: string
  ): NotificationItem[];
  markAllNotificationsRead(userId: string): NotificationItem[];
  deleteNotification(
    userId: string,
    notificationId: string
  ): NotificationItem[];
}

export interface PreferencesServiceContract {
  getMyPreferences(userId: string): GiftPreferences | null;
  upsertMyPreferences(
    user: User,
    input: UpsertGiftPreferencesInput
  ): GiftPreferences;
  getRecipientPreferencesForGiver(
    giver: User,
    groupId: string
  ): GiftPreferences | null;
}

export interface ChatServiceContract {
  getChatThreadsForUser(user: User, groupId?: string): AnonymousChatThread[];
  sendMessage(user: User, threadId: string, body: string): ChatMessage;
  markThreadRead(user: User, threadId: string): void;
}

export interface PaymentServiceContract {
  getPaymentsForGroup(group: Group, participants: Participant[]): PaymentRecord[];
  getMyPayment(
    group: Group,
    participants: Participant[],
    user: User
  ): PaymentRecord | null;
  submitPayment(
    actor: User,
    group: Group,
    participants: Participant[],
    input: SubmitPaymentInput
  ): PaymentRecord;
  approvePayment(actor: User, group: Group, paymentId: string): PaymentRecord;
  rejectPayment(
    actor: User,
    group: Group,
    paymentId: string,
    reason: string
  ): PaymentRecord;
  getPaymentSummary(records: PaymentRecord[]): PaymentSummary;
}
