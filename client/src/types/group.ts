export type GroupStatus =
  | "draft"
  | "registration_open"
  | "registration_closed"
  | "draw_completed"
  | "exchange_completed";

export type GroupVisibility = "invitation_only" | "public";

export interface Group {
  id: string;
  name: string;
  description: string;
  /** Emoji-based group avatar (frontend-only). */
  avatar: string;
  budgetMin: number;
  budgetMax: number;
  /** Only ETB is supported in this phase. */
  currency: "ETB";
  registrationDeadline: string; // ISO
  drawDate: string; // ISO
  exchangeDate: string; // ISO
  visibility: GroupVisibility;
  /** User id of the group administrator (group owner). */
  ownerId: string;
  status: GroupStatus;
  /** Group-level join code, generated at creation. */
  invitationCode: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateGroupInput {
  name: string;
  description: string;
  avatar: string;
  budgetMin: number;
  budgetMax: number;
  registrationDeadline: string;
  drawDate: string;
  exchangeDate: string;
  visibility: GroupVisibility;
  status: GroupStatus;
}

export type UpdateGroupInput = Partial<
  Omit<Group, "id" | "ownerId" | "invitationCode" | "createdAt" | "updatedAt">
>;

export const GROUP_STATUSES: Record<GroupStatus, string> = {
  draft: "Draft",
  registration_open: "Registration Open",
  registration_closed: "Registration Closed",
  draw_completed: "Draw Completed",
  exchange_completed: "Exchange Completed",
};

/** Deterministic emoji choices for the avatar picker. */
export const GROUP_AVATARS = ["🎄", "🎅", "🎁", "❄️", "⭐", "🦌", "🥂", "🕯️", "🧣", "🍪"];
