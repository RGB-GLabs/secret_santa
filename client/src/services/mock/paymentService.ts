import type {
  Group,
  Participant,
  PaymentRecord,
  PaymentSummary,
  SubmitPaymentInput,
  User,
} from "@/types";
import { logActivity } from "./groupService";
import { createNotification } from "./notificationService";
import { markPayment } from "./participantService";
import { generateId, seedIfEmpty, writeCollection } from "./persistence";

const PAYMENTS_KEY = "payments";

const MOCK_RECEIPT_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="220" viewBox="0 0 360 220">
      <rect width="360" height="220" rx="14" fill="#F6F2EA" stroke="#D8C4A9" stroke-width="2"/>
      <rect x="20" y="20" width="320" height="44" rx="8" fill="#922F3E"/>
      <text x="36" y="47" fill="#F6F2EA" font-family="sans-serif" font-size="16" font-weight="700">Payo Receipt · Secret Santa</text>
      <text x="24" y="96" fill="#252923" font-family="sans-serif" font-size="13">Amount: 50 ETB</text>
      <text x="24" y="122" fill="#565B52" font-family="sans-serif" font-size="12">Ref: PAYO-847291-ET</text>
      <text x="24" y="148" fill="#565B52" font-family="sans-serif" font-size="12">Status: Submitted for verification</text>
      <rect x="24" y="168" width="120" height="28" rx="6" fill="#315C49"/>
      <text x="42" y="186" fill="#F6F2EA" font-family="sans-serif" font-size="12" font-weight="600">Payo Verified</text>
    </svg>`
  );

const SEED_PAYMENTS: PaymentRecord[] = [
  {
    id: "pay-off-002",
    groupId: "grp-office-002",
    participantRowId: "prt-off-002",
    participantId: "OF-002",
    participantName: "Abebe Kebede",
    participantEmail: "abebe.k@example.com",
    userId: null,
    amount: 50,
    currency: "ETB",
    provider: "Payo",
    status: "verified",
    transactionReference: "PAYO-109482",
    receiptImageUrl: MOCK_RECEIPT_SVG,
    receiptFileName: "abebe-payo-receipt.svg",
    submittedAt: "2026-12-01T08:50:00.000Z",
    verifiedAt: "2026-12-01T09:05:00.000Z",
    rejectedAt: null,
    rejectionReason: null,
  },
  {
    id: "pay-off-003",
    groupId: "grp-office-002",
    participantRowId: "prt-off-003",
    participantId: "OF-003",
    participantName: "Chaltu Mekonnen",
    participantEmail: "chaltu.m@example.com",
    userId: null,
    amount: 50,
    currency: "ETB",
    provider: "Payo",
    status: "verified",
    transactionReference: "PAYO-220419",
    receiptImageUrl: MOCK_RECEIPT_SVG,
    receiptFileName: "chaltu-payo-receipt.svg",
    submittedAt: "2026-12-01T15:10:00.000Z",
    verifiedAt: "2026-12-01T15:35:00.000Z",
    rejectedAt: null,
    rejectionReason: null,
  },
  {
    id: "pay-off-004",
    groupId: "grp-office-002",
    participantRowId: "prt-off-004",
    participantId: "OF-004",
    participantName: "Dawit Haile",
    participantEmail: "dawit.h@example.com",
    userId: null,
    amount: 50,
    currency: "ETB",
    provider: "Payo",
    status: "pending_verification",
    transactionReference: "PAYO-847291",
    receiptImageUrl: MOCK_RECEIPT_SVG,
    receiptFileName: "dawit-payo-receipt.svg",
    submittedAt: "2026-12-04T11:20:00.000Z",
    verifiedAt: null,
    rejectedAt: null,
    rejectionReason: null,
  },
  {
    id: "pay-off-005",
    groupId: "grp-office-002",
    participantRowId: "prt-off-005",
    participantId: "OF-005",
    participantName: "Selam Tadesse",
    participantEmail: "selam.t@example.com",
    userId: null,
    amount: 50,
    currency: "ETB",
    provider: "Payo",
    status: "unpaid",
    transactionReference: null,
    receiptImageUrl: null,
    receiptFileName: null,
    submittedAt: null,
    verifiedAt: null,
    rejectedAt: null,
    rejectionReason: null,
  },
];

function load(): PaymentRecord[] {
  return seedIfEmpty(PAYMENTS_KEY, () => SEED_PAYMENTS);
}

function save(items: PaymentRecord[]): void {
  writeCollection(PAYMENTS_KEY, items);
}

/**
 * Ensures every non-admin, active participant in a payment-required group
 * has a PaymentRecord synced to localStorage.
 */
export function getPaymentsForGroup(
  group: Group,
  participants: Participant[]
): PaymentRecord[] {
  if (!group.paymentRequired) return [];

  const records = load();
  const nonAdmins = participants.filter(
    (p) =>
      p.groupId === group.id &&
      p.registrationStatus !== "left" &&
      p.role !== "admin"
  );

  let changed = false;
  for (const p of nonAdmins) {
    const existing = records.find(
      (r) => r.groupId === group.id && r.participantRowId === p.id
    );
    if (!existing) {
      records.push({
        id: generateId("pay"),
        groupId: group.id,
        participantRowId: p.id,
        participantId: p.participantId,
        participantName: p.fullName,
        participantEmail: p.email,
        userId: p.userId,
        amount: group.participationFee,
        currency: group.currency,
        provider: group.paymentProvider ?? "Payo",
        status: p.paymentStatus === "paid" ? "verified" : "unpaid",
        transactionReference: null,
        receiptImageUrl: null,
        receiptFileName: null,
        submittedAt: null,
        verifiedAt: p.paymentStatus === "paid" ? p.joinedAt : null,
        rejectedAt: null,
        rejectionReason: null,
      });
      changed = true;
    }
  }
  if (changed) save(records);

  return records
    .filter((r) => r.groupId === group.id)
    .sort((a, b) => a.participantName.localeCompare(b.participantName));
}

export function getMyPayment(
  group: Group,
  participants: Participant[],
  user: User
): PaymentRecord | null {
  const mine = participants.find(
    (p) =>
      p.groupId === group.id &&
      p.userId === user.id &&
      p.registrationStatus !== "left"
  );
  if (!mine || mine.role === "admin") return null;
  const records = getPaymentsForGroup(group, participants);
  return records.find((r) => r.participantRowId === mine.id) ?? null;
}

export function submitPayment(
  actor: User,
  group: Group,
  participants: Participant[],
  input: SubmitPaymentInput
): PaymentRecord {
  const ref = input.transactionReference.trim();
  if (!ref) {
    throw new Error("Please enter your Payo transaction reference.");
  }

  const records = getPaymentsForGroup(group, participants);
  const mine = participants.find(
    (p) =>
      p.groupId === group.id &&
      p.userId === actor.id &&
      p.registrationStatus !== "left"
  );
  if (!mine) {
    throw new Error("You are not a participant in this group.");
  }

  const all = load();
  const idx = all.findIndex(
    (r) => r.groupId === group.id && r.participantRowId === mine.id
  );
  const now = new Date().toISOString();

  if (idx === -1) {
    // Fallback if record wasn't persisted yet
    const created: PaymentRecord = {
      id: generateId("pay"),
      groupId: group.id,
      participantRowId: mine.id,
      participantId: mine.participantId,
      participantName: mine.fullName,
      participantEmail: mine.email,
      userId: actor.id,
      amount: group.participationFee,
      currency: group.currency,
      provider: group.paymentProvider ?? "Payo",
      status: "pending_verification",
      transactionReference: ref,
      receiptImageUrl: input.receiptImageUrl,
      receiptFileName: input.receiptFileName,
      submittedAt: now,
      verifiedAt: null,
      rejectedAt: null,
      rejectionReason: null,
    };
    all.push(created);
    save(all);
    return created;
  }

  const updated: PaymentRecord = {
    ...records.find((r) => r.participantRowId === mine.id)!,
    status: "pending_verification",
    transactionReference: ref,
    receiptImageUrl: input.receiptImageUrl,
    receiptFileName: input.receiptFileName,
    submittedAt: now,
    rejectedAt: null,
    rejectionReason: null,
  };

  all[idx] = updated;
  save(all);

  createNotification({
    userId: group.ownerId,
    groupId: group.id,
    type: "payment_verified",
    title: `Payment submitted in ${group.name}`,
    message: `${actor.fullName} submitted reference ${ref} for verification.`,
    actionUrl: `/groups/${group.id}/payments`,
  });

  return updated;
}

export function approvePayment(
  actor: User,
  group: Group,
  paymentId: string
): PaymentRecord {
  if (group.ownerId !== actor.id) {
    throw new Error("Only the group administrator can verify payments.");
  }
  const all = load();
  const idx = all.findIndex((r) => r.id === paymentId && r.groupId === group.id);
  if (idx === -1) throw new Error("Payment record not found.");

  const now = new Date().toISOString();
  const updated: PaymentRecord = {
    ...all[idx],
    status: "verified",
    verifiedAt: now,
    rejectedAt: null,
    rejectionReason: null,
  };
  all[idx] = updated;
  save(all);

  // Link verified payment directly to participant eligibility.
  markPayment(updated.participantRowId, "paid");

  logActivity({
    groupId: group.id,
    actorName: actor.fullName,
    type: "payment_completed",
    message: `${actor.fullName} verified ${updated.participantName}'s ${updated.amount} ${updated.currency} payment.`,
  });

  if (updated.userId) {
    createNotification({
      userId: updated.userId,
      groupId: group.id,
      type: "payment_verified",
      title: `Payment verified for ${group.name}`,
      message: `Your ${updated.amount} ${updated.currency} participation fee is verified. You are eligible for the draw!`,
      actionUrl: `/groups/${group.id}/payments`,
    });
  }

  return updated;
}

export function rejectPayment(
  actor: User,
  group: Group,
  paymentId: string,
  reason: string
): PaymentRecord {
  if (group.ownerId !== actor.id) {
    throw new Error("Only the group administrator can reject payments.");
  }
  const cleanReason = reason.trim();
  if (!cleanReason) {
    throw new Error("Please provide a rejection reason.");
  }

  const all = load();
  const idx = all.findIndex((r) => r.id === paymentId && r.groupId === group.id);
  if (idx === -1) throw new Error("Payment record not found.");

  const updated: PaymentRecord = {
    ...all[idx],
    status: "rejected",
    rejectedAt: new Date().toISOString(),
    rejectionReason: cleanReason,
  };
  all[idx] = updated;
  save(all);

  markPayment(updated.participantRowId, "pending");

  if (updated.userId) {
    createNotification({
      userId: updated.userId,
      groupId: group.id,
      type: "payment_verified",
      title: `Payment needs attention in ${group.name}`,
      message: `Your payment was rejected: ${cleanReason}`,
      actionUrl: `/groups/${group.id}/payments`,
    });
  }

  return updated;
}

export function getPaymentSummary(records: PaymentRecord[]): PaymentSummary {
  const verifiedCount = records.filter((r) => r.status === "verified").length;
  const pendingCount = records.filter(
    (r) => r.status === "pending_verification"
  ).length;
  const rejectedCount = records.filter((r) => r.status === "rejected").length;
  const unpaidCount = records.filter((r) => r.status === "unpaid").length;

  const expectedAmount = records.reduce((s, r) => s + r.amount, 0);
  const collectedAmount = records
    .filter((r) => r.status === "verified")
    .reduce((s, r) => s + r.amount, 0);

  return {
    totalParticipants: records.length,
    expectedAmount,
    collectedAmount,
    verifiedCount,
    pendingCount,
    rejectedCount,
    unpaidCount,
  };
}
