import type { GroupStatus, InvitationStatus, PaymentStatus } from "@/types";
import { Badge } from "@/components/ui/Badge";

const GROUP_STYLES: Record<GroupStatus, { label: string; variant: "wine" | "forest" | "beige" | "charcoal" }> = {
  draft: { label: "Draft", variant: "beige" },
  registration_open: { label: "Registration Open", variant: "forest" },
  registration_closed: { label: "Registration Closed", variant: "wine" },
  draw_completed: { label: "Draw Completed", variant: "wine" },
  exchange_completed: { label: "Exchange Completed", variant: "charcoal" },
};

export function GroupStatusBadge({ status }: { status: GroupStatus }) {
  const style = GROUP_STYLES[status];
  return (
    <Badge variant={style.variant}>
      <span
        className="h-1.5 w-1.5 rounded-full bg-current"
        aria-hidden="true"
      />
      {style.label}
    </Badge>
  );
}

const INVITATION_STYLES: Record<
  InvitationStatus,
  { label: string; variant: "wine" | "forest" | "beige" | "charcoal" }
> = {
  pending: { label: "Pending", variant: "beige" },
  accepted: { label: "Accepted", variant: "forest" },
  declined: { label: "Declined", variant: "wine" },
  expired: { label: "Expired", variant: "charcoal" },
  revoked: { label: "Revoked", variant: "wine" },
};

export function InvitationStatusBadge({ status }: { status: InvitationStatus }) {
  const style = INVITATION_STYLES[status];
  return <Badge variant={style.variant}>{style.label}</Badge>;
}

const PAYMENT_STYLES: Record<
  PaymentStatus,
  { label: string; variant: "wine" | "forest" | "beige" }
> = {
  not_required: { label: "—", variant: "beige" },
  pending: { label: "Pending", variant: "wine" },
  paid: { label: "Paid", variant: "forest" },
  waived: { label: "Waived", variant: "beige" },
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const style = PAYMENT_STYLES[status];
  return <Badge variant={style.variant}>{style.label}</Badge>;
}
