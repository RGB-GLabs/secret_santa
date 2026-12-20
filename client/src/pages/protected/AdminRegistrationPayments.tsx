import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { StatCard } from "@/components/ui/StatCard";
import { Table, type TableColumn } from "@/components/ui/Table";
import { Tabs, type TabOption } from "@/components/ui/Tabs";
import { ApiError, USE_MOCK_SERVICES } from "@/services/api/apiClient";
import {
  adminApproveRegistrationPayment,
  adminListRegistrationPayments,
  adminRejectRegistrationPayment,
  type AdminRegistrationPaymentView,
  type RegistrationPaymentStatus,
} from "@/services/api/paymentService";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";
import { formatDateTime } from "@/lib/format";

type StatusFilter = "ALL" | RegistrationPaymentStatus;

const STATUS_BADGE: Record<
  RegistrationPaymentStatus,
  "beige" | "wine" | "forest"
> = {
  PENDING: "beige",
  PENDING_VERIFICATION: "wine",
  PAID: "forest",
  REJECTED: "wine",
};

const STATUS_LABEL: Record<RegistrationPaymentStatus, string> = {
  PENDING: "Unpaid",
  PENDING_VERIFICATION: "Pending verification",
  PAID: "Approved",
  REJECTED: "Rejected",
};

export default function AdminRegistrationPayments() {
  const user = useAuthStore((s) => s.user);
  const [records, setRecords] = useState<AdminRegistrationPaymentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<StatusFilter>("PENDING_VERIFICATION");
  const [query, setQuery] = useState("");

  const [approveTarget, setApproveTarget] =
    useState<AdminRegistrationPaymentView | null>(null);
  const [approvalNotes, setApprovalNotes] = useState("");
  const [rejectTarget, setRejectTarget] =
    useState<AdminRegistrationPaymentView | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [acting, setActing] = useState(false);

  const loadPayments = useCallback(async () => {
    if (USE_MOCK_SERVICES || user?.role !== "admin") {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await adminListRegistrationPayments({
        status: "ALL",
        limit: 200,
      });
      setRecords(list);
    } catch (err) {
      toast.error(
        "Failed to load registration payments",
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const counts = useMemo(() => {
    return {
      all: records.length,
      pendingVerification: records.filter(
        (r) => r.status === "PENDING_VERIFICATION"
      ).length,
      paid: records.filter((r) => r.status === "PAID").length,
      rejected: records.filter((r) => r.status === "REJECTED").length,
    };
  }, [records]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (filter !== "ALL" && r.status !== filter) return false;
      if (!q) return true;
      const fullName = `${r.user.firstName} ${r.user.lastName}`.toLowerCase();
      return (
        fullName.includes(q) ||
        r.user.email.toLowerCase().includes(q) ||
        (r.transactionId ?? "").toLowerCase().includes(q)
      );
    });
  }, [records, filter, query]);

  if (user?.role !== "admin") {
    return (
      <EmptyState
        icon={<ShieldCheck size={24} />}
        title="Administrator access required"
        description="Only system administrators can verify 30 ETB Telebirr registration payments."
      />
    );
  }

  if (USE_MOCK_SERVICES) {
    return (
      <EmptyState
        icon={<Wallet size={24} />}
        title="Backend required"
        description="Set VITE_USE_MOCK_SERVICES=false and connect the Express backend to review Telebirr registration payments."
      />
    );
  }

  const handleApprove = async (e: FormEvent) => {
    e.preventDefault();
    if (!approveTarget) return;
    setActing(true);
    try {
      await adminApproveRegistrationPayment(approveTarget.id, approvalNotes);
      toast.success(
        "Registration approved",
        `${approveTarget.user.email} has been activated and emailed a verification link.`
      );
      setApproveTarget(null);
      setApprovalNotes("");
      await loadPayments();
    } catch (err) {
      toast.error(
        "Approval failed",
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Could not approve payment."
      );
    } finally {
      setActing(false);
    }
  };

  const handleReject = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setActing(true);
    try {
      await adminRejectRegistrationPayment(rejectTarget.id, rejectReason);
      toast.info(
        "Payment rejected",
        `${rejectTarget.user.email} can resubmit a corrected Telebirr TXN ID.`
      );
      setRejectTarget(null);
      setRejectReason("");
      await loadPayments();
    } catch (err) {
      toast.error(
        "Rejection failed",
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Please enter a valid reason."
      );
    } finally {
      setActing(false);
    }
  };

  const tabs: TabOption<StatusFilter>[] = [
    {
      value: "PENDING_VERIFICATION",
      label: "Pending review",
      badge: counts.pendingVerification,
    },
    { value: "PAID", label: "Approved", badge: counts.paid },
    { value: "REJECTED", label: "Rejected", badge: counts.rejected },
    { value: "ALL", label: "All", badge: counts.all },
  ];

  const columns: TableColumn<AdminRegistrationPaymentView>[] = [
    {
      key: "user",
      header: "Registrant",
      render: (r) => (
        <div>
          <p className="font-medium text-charcoal">
            {r.user.firstName} {r.user.lastName}
          </p>
          <p className="text-xs text-charcoal-soft">{r.user.email}</p>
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
      key: "txn",
      header: "Telebirr TXN ID",
      render: (r) => (
        <span className="font-mono text-xs text-charcoal">
          {r.transactionId ?? "—"}
        </span>
      ),
    },
    {
      key: "submitted",
      header: "Submitted",
      render: (r) => (
        <span className="text-xs text-charcoal-soft">
          {r.submittedAt ? formatDateTime(r.submittedAt) : "Not yet submitted"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <div className="space-y-1">
          <Badge variant={STATUS_BADGE[r.status]}>{STATUS_LABEL[r.status]}</Badge>
          {r.status === "REJECTED" && r.rejectionReason && (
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
      render: (r) =>
        r.status === "PENDING_VERIFICATION" ? (
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setApproveTarget(r);
                setApprovalNotes("");
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-forest px-2.5 py-1.5 text-xs font-medium text-cream hover:bg-forest-dark"
            >
              <Check size={13} />
              Approve
            </button>
            <button
              type="button"
              onClick={() => {
                setRejectTarget(r);
                setRejectReason("");
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-wine/40 px-2.5 py-1.5 text-xs font-medium text-wine hover:bg-wine/10"
            >
              <X size={13} />
              Reject
            </button>
          </div>
        ) : (
          <span className="text-xs text-charcoal-faint">
            {r.verifiedAt ? `Verified ${formatDateTime(r.verifiedAt)}` : "—"}
          </span>
        ),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-7">
      <PageHeader
        title="Registration Fee Verification"
        subtitle="Verify manual 30 ETB Telebirr transfers submitted by newly registered users before activating their accounts."
        actions={
          <Button
            variant="outline"
            size="sm"
            loading={loading}
            icon={<RefreshCw size={15} />}
            onClick={() => void loadPayments()}
          >
            Refresh
          </Button>
        }
      />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Pending verification"
          value={counts.pendingVerification}
          icon={<Clock size={18} />}
          tone="wine"
        />
        <StatCard
          label="Approved accounts"
          value={counts.paid}
          icon={<CheckCircle2 size={18} />}
          tone="forest"
        />
        <StatCard
          label="Rejected"
          value={counts.rejected}
          icon={<X size={18} />}
          tone="beige"
        />
        <StatCard
          label="Total records"
          value={counts.all}
          icon={<Wallet size={18} />}
          tone="beige"
        />
      </section>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          options={tabs}
          value={filter}
          onChange={setFilter}
          ariaLabel="Filter registration payments"
        />
        <div className="w-full sm:w-72">
          <Input
            placeholder="Search name, email, or TXN ID…"
            icon={<Search size={16} />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <Table
        columns={columns}
        data={filtered}
        rowKey={(r) => r.id}
        emptyState={
          <EmptyState
            icon={<Wallet size={24} />}
            title="No registration payments in this view"
            description="When users submit their 30 ETB Telebirr transaction ID, they will appear here for manual review."
          />
        }
      />

      <Modal
        open={!!approveTarget}
        onClose={() => setApproveTarget(null)}
        title="Approve 30 ETB Telebirr payment"
        description={
          approveTarget
            ? `Confirm you received ${approveTarget.amount} ${approveTarget.currency} in Telebirr under TXN ID ${approveTarget.transactionId ?? "—"} from ${approveTarget.user.email}.`
            : undefined
        }
      >
        <form onSubmit={handleApprove} className="space-y-4">
          <Input
            label="Verification note (optional)"
            placeholder="e.g. Verified in Telebirr statement"
            value={approvalNotes}
            onChange={(e) => setApprovalNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setApproveTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={acting}>
              Approve & activate user
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title="Reject Telebirr transaction ID"
        description={
          rejectTarget
            ? `Tell ${rejectTarget.user.email} why TXN ID ${rejectTarget.transactionId ?? "—"} could not be verified.`
            : undefined
        }
      >
        <form onSubmit={handleReject} className="space-y-4">
          <Input
            label="Rejection reason"
            required
            placeholder="e.g. Transaction ID not found or amount mismatch"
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
            <Button type="submit" loading={acting}>
              Confirm rejection
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
