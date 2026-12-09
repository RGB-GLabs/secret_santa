export type Gender =
  | "male"
  | "female"
  | "non_binary"
  | "other"
  | "undisclosed";

export const GENDER_LABELS: Record<Gender, string> = {
  male: "Male",
  female: "Female",
  non_binary: "Non-binary",
  other: "Other",
  undisclosed: "Prefer not to say",
};

export type RegistrationStatus =
  | "admin"
  | "registered"
  | "pending"
  | "left";

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  admin: "Administrator",
  registered: "Registered",
  pending: "Pending",
  left: "Left",
};

export type PaymentStatus = "not_required" | "pending" | "paid" | "waived";

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  not_required: "Not required",
  pending: "Pending",
  paid: "Paid",
  waived: "Waived",
};

/**
 * A participant belongs to exactly one group. Participants created by an
 * administrator through the add/bulk-import flows have no linked user
 * account; participants who join via invitation carry a `userId`.
 */
export interface Participant {
  id: string;
  groupId: string;
  fullName: string;
  /** Human-readable identifier, unique within the group. */
  participantId: string;
  gender: Gender;
  email: string | null;
  phone: string | null;
  /** Group-level role. The group owner is always an admin. */
  role: "admin" | "participant";
  /** Linked user account, when the participant has signed up / joined. */
  userId: string | null;
  registrationStatus: RegistrationStatus;
  paymentStatus: PaymentStatus;
  joinedAt: string;
}

export interface AddParticipantInput {
  groupId: string;
  fullName: string;
  participantId: string;
  gender: Gender;
  email?: string | null;
  phone?: string | null;
  /** Set when the participant joins through an invitation. */
  userId?: string | null;
  registrationStatus?: RegistrationStatus;
  role?: "admin" | "participant";
}

export type UpdateParticipantInput = Partial<
  Omit<Participant, "id" | "groupId" | "joinedAt">
>;

/** A row of a parsed CSV/Excel file, with its validation verdict. */
export interface ImportRow {
  /** 1-based row number from the source file. */
  rowNumber: number;
  name: string;
  id: string;
  gender: string;
  email: string;
  phone: string;
  /** Empty when the row has not been validated yet. */
  errors: string[];
  /** Set when the row was edited by the user in the preview. */
  edited?: boolean;
}

export interface ImportSummary {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  imported: number;
}
