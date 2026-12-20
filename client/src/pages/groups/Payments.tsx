import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  FileImage,
  Search,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatCard } from "@/components/ui/StatCard";
import { Modal } from "@/components/ui/Modal";
import { Table, type TableColumn } from "@/components/ui/Table";
import { Toggle } from "@/components/ui/Toggle";
import { GroupTabs } from "@/components/groups/GroupTabs";
import {
  PAYMENT_VERIFICATION_LABELS,
  type PaymentRecord,
  type PaymentVerificationStatus,
} from "@/types/payment";
import { useAuthStore } from "@/stores/authStore";
import { useGroupStore } from "@/stores/groupStore";
import { useNotificationStore } from "@/stores/notificationStore";
import * as paymentService from "@/services/api/paymentService";
import { toast } from "@/stores/toastStore";
import { formatDate, formatDateTime } from "@/lib/format";
import { useGroupContext } from "./useGroup";

const STATUS_BADGE: Record<
  PaymentVerificationStatus,
  "beige" | "wine" | "forest"
> = {
  unpaid: "beige",
  pending_verification: "wine",
  verified: "forest",
  rejected: "wine",
};

export default function Payments() {
  const { group, participants, isAdmin, notFound, refresh } = useGroupContext();
  const user = useAuthStore((s) => s.user);
  const updateGroup = useGroupStore((s) => s.updateGroup);
  const refreshNotifications = useNotificationStore((s) => s.refresh);

  const [tick, setTick] = useState(0);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Participant submission state
  const [txRef, setTxRef] = useState("");
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptName, setReceiptName] = useState<string | null>(null);
  const [receiptMimeType, setReceiptMimeType] = useState<string | null>(null);
  const [receiptSizeBytes, setReceiptSizeBytes] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Loaded records & my payment
  const [records, setRecords] = useState<PaymentRecord[]>([]);
  const [myPayment, setMyPayment] = useState<PaymentRecord | null>(null);

  // Admin modals
  const [previewRecord, setPreviewRecord] = useState<PaymentRecord | null>(null);
  const [rejectTarget, setRejectTarget] = useState<PaymentRecord | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [feeDraft, setFeeDraft] = useState<string>(
    group ? String(group.participationFee) : "50"
  );

  const loadPaymentData = useCallback(async () => {
    if (!group || !user) {
      setRecords([]);
      setMyPayment(null);
      return;
    }

    try {
      const [mine, all] = await Promise.all([
        paymentService.getMyPayment(group, participants, user),
        isAdmin
          ? paymentService.getPaymentsForGroup(group, participants)
          : Promise.resolve([]),
      ]);
      setMyPayment(mine);
      setRecords(all);
    } catch {
      // Keep current view if transient fetch fails
    }
  }, [group, participants, user, isAdmin]);

  useEffect(() => {
    void loadPaymentData();
  }, [loadPaymentData, tick]);

  useEffect(() => {
    if (group) {
      setFeeDraft(String(group.participationFee || 50));
    }
  }, [group?.id, group?.participationFee]);

  const summary = useMemo(
    () => paymentService.getPaymentSummary(records),
    [records]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (
        q &&
        !r.participantName.toLowerCase().includes(q) &&
        !r.participantId.toLowerCase().includes(q) &&
        !(r.transactionReference ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [records, query, statusFilter]);

  if (notFound) {
    return (
      <EmptyState
        icon={<Wallet size={24} />}
        title="Group not found"
        description="This group doesn't exist or you no longer have access to it."
        action={
          <Link to="/groups" className="text-sm font-medium text-wine hover:underline">
            Back to my groups
          </Link>
        }
      />
    );
  }
  if (!group || !user) return null;

  const bump = () => {
    setTick((t) => t + 1);
    refresh();
    void refreshNotifications();
  };

  const handleReceiptChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      toast.error("Invalid receipt", "Please upload a PNG, JPG, WebP, or PDF receipt.");
      return;
    }
    if (file.size > 1_500_000) {
      toast.error("File too large", "Please choose a receipt image smaller than 1.5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setReceiptUrl(reader.result);
        setReceiptName(file.name);
        setReceiptMimeType(file.type || "image/png");
        setReceiptSizeBytes(file.size);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleParticipantSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await paymentService.submitGroupPayment(
        user,
        group,
        participants,
        myPayment?.id ?? null,
        {
          transactionReference: txRef,
          receiptImageUrl: receiptUrl,
          receiptFileName: receiptName,
          receiptMimeType,
          receiptSizeBytes,
        }
      );
      setTxRef("");
      setReceiptUrl(null);
      setReceiptName(null);
      setReceiptMimeType(null);
      setReceiptSizeBytes(null);
      bump();
      toast.success(
        "Payment submitted",
        "Your Telebirr transaction ID is now pending organizer verification."
      );
    } catch (err) {
      toast.error(
        "Submission failed",
        err instanceof Error ? err.message : "Please check your details."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (record: PaymentRecord) => {
    try {
      await paymentService.approveGroupPayment(
        user,
        group,
        participants,
        record.id
      );
      setPreviewRecord(null);
      bump();
      toast.success(
        "Payment verified",
        `${record.participantName} is now eligible for the draw.`
      );
    } catch (err) {
      toast.error(
        "Could not approve",
        err instanceof Error ? err.message : "Please try again."
      );
    }
  };

  const handleReject = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      await paymentService.rejectGroupPayment(
        user,
        group,
        participants,
        rejectTarget.id,
        rejectReason
      );
      toast.info(
        "Payment rejected",
        `${rejectTarget.participantName} has been notified to resubmit.`
      );
      setRejectTarget(null);
      setRejectReason("");
      setPreviewRecord(null);
      bump();
    } catch (err) {
      toast.error(
        "Could not reject",
        err instanceof Error ? err.message : "Please enter a reason."
      );
    }
  };

  const handleTogglePayment = async (enabled: boolean) => {
    try {
      await updateGroup(group.id, {
        paymentRequired: enabled,
        participationFee: enabled ? Number(feeDraft) || 50 : 0,
        paymentProvider: enabled ? "telebirr" : null,
      });
      bump();
      toast.success(
        enabled ? "Payments enabled" : "Payments disabled",
        enabled
          ? "Participants must verify their fee before entering the draw."
          : "No participation fee is required for this group."
      );
    } catch (err) {
      toast.error(
        "Could not update payment settings",
        err instanceof Error ? err.message : "Please try again."
      );
    }
  };

  const columns: TableColumn<PaymentRecord>[] = [
    {
      key: "participant",
      header: "Participant",
      render: (r) => (
        <div>
          <p className="font-medium text-charcoal">{r.participantName}</p>
          <p className="text-xs text-charcoal-faint">{r.participantId}</p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Fee",
      render: (r) => (
        <span className="font-medium">
          {r.amount} {r.currency}
        </span>
      ),
    },
    {
      key: "ref",
      header: "Reference",
      render: (r) => (
        <span className="font-mono text-xs text-charcoal-soft">
          {r.transactionReference ?? "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <div className="space-y-1">
          <Badge variant={STATUS_BADGE[r.status]}>
            {PAYMENT_VERIFICATION_LABELS[r.status]}
          </Badge>
          {r.status === "rejected" && r.rejectionReason && (
            <p className="max-w-[200px] text-[11px] text-wine">
              {r.rejectionReason}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="flex justify-end gap-1.5">
          {r.receiptImageUrl && (
            <button
              type="button"
              onClick={() => setPreviewRecord(r)}
              className="inline-flex items-center gap-1 rounded-lg border border-beige-dark px-2.5 py-1.5 text-xs font-medium text-charcoal hover:bg-beige/50"
            >
              <Eye size={13} aria-hidden="true" />
              Receipt
            </button>
          )}
          {r.status !== "verified" && (
            <button
              type="button"
              onClick={() => handleApprove(r)}
              className="inline-flex items-center gap-1 rounded-lg bg-forest px-2.5 py-1.5 text-xs font-medium text-cream hover:bg-forest-dark"
            >
              <Check size={13} aria-hidden="true" />
              Approve
            </button>
          )}
          {r.status === "pending_verification" && (
            <button
              type="button"
              onClick={() => {
                setRejectTarget(r);
                setRejectReason("");
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-wine/40 px-2.5 py-1.5 text-xs font-medium text-wine hover:bg-wine/10"
            >
              <X size={13} aria-hidden="true" />
              Reject
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-7">
      <Link
        to={`/groups/${group.id}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal-soft transition-colors hover:text-wine"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Back to {group.name}
      </Link>

      <PageHeader
        title="Participation payments"
        subtitle={
          group.paymentRequired
            ? `${group.participationFee} ${group.currency} participation fee via ${group.paymentProvider ?? "Telebirr"}.`
            : "No participation fee is currently required for this group."
        }
      />

      <GroupTabs isAdmin={isAdmin} />

      {/* Admin quick configuration */}
      {isAdmin && (
        <Card>
          <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <Toggle
              checked={group.paymentRequired}
              onChange={handleTogglePayment}
              label="Require participation fee"
              description="Require verified Telebirr payment before participants can join the Secret Santa draw."
            />
            {group.paymentRequired && (
              <div className="flex items-end gap-2">
                <Input
                  label="Fee (ETB)"
                  type="number"
                  min={1}
                  className="w-28"
                  value={feeDraft}
                  onChange={(e) => setFeeDraft(e.target.value)}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    const num = Math.max(1, Number(feeDraft) || 50);
                    try {
                      await updateGroup(group.id, { participationFee: num });
                      bump();
                      toast.success("Fee updated", `Fee set to ${num} ETB.`);
                    } catch (err) {
                      toast.error(
                        "Could not update fee",
                        err instanceof Error ? err.message : "Please try again."
                      );
                    }
                  }}
                >
                  Save fee
                </Button>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {!group.paymentRequired ? (
        <EmptyState
          icon={<Wallet size={24} />}
          title="Free to participate"
          description="This Secret Santa group does not require a participation fee."
        />
      ) : (
        <>
          {/* Participant self-payment flow */}
          {myPayment && (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-charcoal">
                      My participation fee
                    </h2>
                    <p className="mt-0.5 text-xs text-charcoal-soft">
                      Due before {formatDate(group.registrationDeadline)} ·{" "}
                      {myPayment.amount} {myPayment.currency} via{" "}
                      {myPayment.provider}
                    </p>
                  </div>
                  <Badge variant={STATUS_BADGE[myPayment.status]}>
                    {PAYMENT_VERIFICATION_LABELS[myPayment.status]}
                  </Badge>
                </div>
              </CardHeader>
              <CardBody className="space-y-5">
                {myPayment.status === "verified" ? (
                  <div className="flex items-center gap-3 rounded-xl border border-forest/30 bg-forest/10 p-4 text-sm text-forest">
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>
                      Verified! Reference{" "}
                      <strong className="font-mono">
                        {myPayment.transactionReference ?? "confirmed"}
                      </strong>{" "}
                      confirmed on{" "}
                      {myPayment.verifiedAt
                        ? formatDateTime(myPayment.verifiedAt)
                        : "record"}.
                    </span>
                  </div>
                ) : (
                  <>
                    {myPayment.status === "rejected" && myPayment.rejectionReason && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 rounded-xl border border-wine/30 bg-wine/5 p-4 text-sm text-wine"
                      >
                        <AlertTriangle size={17} className="mt-0.5 shrink-0" />
                        <div>
                          <p className="font-semibold">Payment rejected</p>
                          <p className="mt-0.5 text-xs">
                            {myPayment.rejectionReason} — please submit a corrected
                            reference or clearer receipt below.
                          </p>
                        </div>
                      </div>
                    )}

                    {myPayment.status === "pending_verification" && (
                      <div className="flex items-center gap-2.5 rounded-xl border border-beige-dark bg-beige/40 p-4 text-sm text-charcoal">
                        <Clock size={17} className="text-wine" aria-hidden="true" />
                        <span>
                          Submitted reference{" "}
                          <strong className="font-mono">
                            {myPayment.transactionReference}
                          </strong>{" "}
                          — waiting for organizer verification.
                        </span>
                      </div>
                    )}

                    <div className="rounded-xl border border-beige-dark/60 bg-cream/60 p-4 text-xs leading-relaxed text-charcoal-soft">
                      <p className="font-semibold text-charcoal">
                        Manual Telebirr payment instructions
                      </p>
                      <p className="mt-1">
                        Send{" "}
                        <strong className="text-charcoal">
                          {myPayment.amount} {myPayment.currency}
                        </strong>{" "}
                        via Telebirr to your group organizer (include group code{" "}
                        <strong className="font-mono text-charcoal">
                          {group.invitationCode}
                        </strong>
                        ), then submit your Telebirr transaction ID and optional
                        receipt below for manual verification.
                      </p>
                    </div>

                    <form
                      onSubmit={handleParticipantSubmit}
                      className="grid gap-4 sm:grid-cols-2"
                    >
                      <Input
                        label="Telebirr transaction ID"
                        required
                        placeholder="e.g. TB992310AA"
                        value={txRef}
                        onChange={(e) => setTxRef(e.target.value)}
                      />
                      <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-charcoal">
                          Upload receipt screenshot (optional)
                        </label>
                        <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-beige-dark bg-white/80 px-3.5 text-xs text-charcoal-soft hover:border-wine">
                          <Upload size={15} className="text-wine" aria-hidden="true" />
                          <span className="truncate">
                            {receiptName ?? "Choose PNG, JPG, or PDF receipt"}
                          </span>
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            className="sr-only"
                            onChange={handleReceiptChange}
                          />
                        </label>
                      </div>
                      <div className="sm:col-span-2 flex justify-end">
                        <Button type="submit" loading={submitting} icon={<Check size={16} />}>
                          {submitting ? "Submitting…" : "Submit payment for verification"}
                        </Button>
                      </div>
                    </form>
                  </>
                )}
              </CardBody>
            </Card>
          )}

          {/* Admin payment dashboard */}
          {isAdmin && (
            <div className="space-y-6">
              <section
                className="grid grid-cols-2 gap-4 lg:grid-cols-4"
                aria-label="Payment totals"
              >
                <StatCard
                  label="Expected total"
                  value={`${summary.expectedAmount} ${group.currency}`}
                  icon={<Wallet size={18} />}
                  tone="beige"
                />
                <StatCard
                  label="Verified"
                  value={`${summary.verifiedCount} (${summary.collectedAmount} ${group.currency})`}
                  icon={<CheckCircle2 size={18} />}
                  tone="forest"
                />
                <StatCard
                  label="Pending review"
                  value={summary.pendingCount}
                  icon={<Clock size={18} />}
                  tone="wine"
                />
                <StatCard
                  label="Rejected / Unpaid"
                  value={summary.rejectedCount + summary.unpaidCount}
                  icon={<AlertTriangle size={18} />}
                  tone="beige"
                />
              </section>

              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="flex-1">
                  <Input
                    placeholder="Search participant or reference…"
                    icon={<Search size={16} />}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  options={[
                    { value: "all", label: "All statuses" },
                    { value: "pending_verification", label: "Pending verification" },
                    { value: "verified", label: "Verified" },
                    { value: "rejected", label: "Rejected" },
                    { value: "unpaid", label: "Unpaid" },
                  ]}
                />
              </div>

              <Table
                columns={columns}
                data={filtered}
                rowKey={(r) => r.id}
                emptyState={
                  <EmptyState
                    icon={<Wallet size={24} />}
                    title="No matching payment records"
                    description="Adjust your search or status filter."
                  />
                }
              />
            </div>
          )}
        </>
      )}

      {/* Receipt preview modal */}
      <Modal
        open={!!previewRecord}
        onClose={() => setPreviewRecord(null)}
        title="Payment receipt preview"
        description={
          previewRecord
            ? `${previewRecord.participantName} · Ref: ${previewRecord.transactionReference ?? "—"}`
            : undefined
        }
      >
        {previewRecord && (
          <div className="space-y-4">
            {previewRecord.receiptImageUrl ? (
              <img
                src={previewRecord.receiptImageUrl}
                alt={`Receipt for ${previewRecord.participantName}`}
                className="max-h-72 w-full rounded-xl border border-beige-dark object-contain bg-cream"
              />
            ) : (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-beige-dark py-10 text-xs text-charcoal-soft">
                <FileImage size={16} />
                No receipt file attached
              </div>
            )}
            <div className="flex justify-end gap-2">
              {previewRecord.status === "pending_verification" && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setRejectTarget(previewRecord);
                    setRejectReason("");
                  }}
                >
                  Reject
                </Button>
              )}
              {previewRecord.status !== "verified" && (
                <Button onClick={() => handleApprove(previewRecord)}>
                  Approve payment
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Reject reason modal */}
      <Modal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title="Reject payment submission"
        description={
          rejectTarget
            ? `Tell ${rejectTarget.participantName} why their submission could not be verified.`
            : undefined
        }
      >
        <form onSubmit={handleReject} className="space-y-4">
          <Input
            label="Rejection reason"
            required
            placeholder="e.g. Receipt image is blurry or reference does not match"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRejectTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Confirm rejection</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
