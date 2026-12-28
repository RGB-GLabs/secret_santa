import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock, RefreshCw, Search, ShieldCheck, Wallet, X } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { StatCard } from "@/components/ui/StatCard";
import { Table, type TableColumn } from "@/components/ui/Table";
import { Tabs, type TabOption } from "@/components/ui/Tabs";
import {
  Skeleton,
  SkeletonRegion,
  SkeletonStatCard,
  SkeletonTable,
} from "@/components/ui/Skeleton";
import { ApiError, USE_MOCK_SERVICES } from "@/services/api/apiClient";
import {
  adminListRegistrationPayments,
  type AdminRegistrationPaymentView,
  type RegistrationPaymentStatus,
} from "@/services/api/paymentService";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";
import { formatDateTime } from "@/lib/format";

type StatusFilter = "ALL" | RegistrationPaymentStatus;

const STATUS_BADGE: Record<RegistrationPaymentStatus, "beige" | "wine" | "forest"> = {
  PENDING: "beige",
  PENDING_VERIFICATION: "wine",
  PAID: "forest",
  REJECTED: "wine",
};

const STATUS_LABEL: Record<RegistrationPaymentStatus, string> = {
  PENDING: "Unpaid",
  PENDING_VERIFICATION: "Pending verification",
  PAID: "Paid",
  REJECTED: "Rejected",
};

function methodLabel(_value: string): string {
  return "Telebirr";
}

export default function AdminRegistrationPayments() {
  const user = useAuthStore((s) => s.user);
  const [records, setRecords] = useState<AdminRegistrationPaymentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<StatusFilter>("PENDING_VERIFICATION");
  const [query, setQuery] = useState("");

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
        err instanceof ApiError || err instanceof Error ? err.message : "Please try again."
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
      pendingVerification: records.filter((r) => r.status === "PENDING_VERIFICATION").length,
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
        description="Only system administrators can view registration payment monitoring."
      />
    );
  }

  if (USE_MOCK_SERVICES) {
    return (
      <EmptyState
        icon={<Wallet size={24} />}
        title="Backend required"
        description="Set VITE_USE_MOCK_SERVICES=false and connect the Express backend to monitor Verify.ET registration payments."
      />
    );
  }

  const tabs: TabOption<StatusFilter>[] = [
    {
      value: "PENDING_VERIFICATION",
      label: "Pending verification",
      badge: counts.pendingVerification,
    },
    { value: "PAID", label: "Paid", badge: counts.paid },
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
      key: "method",
      header: "Method",
      render: (r) => (
        <span className="text-xs text-charcoal-soft">{methodLabel(r.paymentMethod)}</span>
      ),
    },
    {
      key: "txn",
      header: "Payment reference",
      render: (r) => (
        <span className="font-mono text-xs text-charcoal">{r.transactionId ?? "—"}</span>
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
            <p className="max-w-[200px] text-[11px] text-wine">{r.rejectionReason}</p>
          )}
          {r.status === "PAID" && r.verifiedAt && (
            <p className="text-[11px] text-charcoal-faint">
              Verified by Verify.ET {formatDateTime(r.verifiedAt)}
            </p>
          )}
        </div>
      ),
    },
  ];

  const initialLoading = loading && records.length === 0;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-7">
      <PageHeader
        title="Registration Payments"
        subtitle="Read-only monitoring of 30 ETB registration payments. Verify.ET automatically verifies Telebirr transaction IDs and activates accounts."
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

      {initialLoading ? (
        <AdminPaymentsSkeleton />
      ) : (
        <>
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              label="Pending verification"
              value={counts.pendingVerification}
              icon={<Clock size={18} />}
              tone="wine"
            />
            <StatCard
              label="Paid accounts"
              value={counts.paid}
              icon={<CheckCircle2 size={18} />}
              tone="forest"
            />
            <StatCard label="Rejected" value={counts.rejected} icon={<X size={18} />} tone="beige" />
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
                placeholder="Search name, email, or reference…"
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
                description="When users submit their Telebirr transaction ID, Verify.ET verification results appear here automatically."
              />
            }
          />
        </>
      )}
    </div>
  );
}

function AdminPaymentsSkeleton() {
  return (
    <SkeletonRegion label="Loading registration payments" className="space-y-7">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <SkeletonStatCard />
        <SkeletonStatCard />
        <SkeletonStatCard />
        <SkeletonStatCard />
      </div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-9 w-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-10 w-full sm:w-72" />
      </div>
      <SkeletonTable rows={6} columns={6} />
    </SkeletonRegion>
  );
}
