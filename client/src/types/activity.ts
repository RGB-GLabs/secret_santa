export type ActivityType =
  | "group_created"
  | "participant_joined"
  | "participant_added"
  | "participant_removed"
  | "invitation_sent"
  | "invitation_accepted"
  | "invitation_declined"
  | "registration_closed"
  | "bulk_imported"
  | "group_updated"
  | "payment_completed"
  | "draw_completed";

export interface Activity {
  id: string;
  /** Null for account-level activities. */
  groupId: string | null;
  /** User who performed the activity. */
  actorName: string;
  type: ActivityType;
  /** Human-readable sentence, e.g. "Sara joined Family 2026". */
  message: string;
  createdAt: string;
}
