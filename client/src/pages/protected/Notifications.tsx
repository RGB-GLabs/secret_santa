import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  Gift,
  MessageCircle,
  Shuffle,
  Trash2,
  UsersRound,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Tabs, type TabOption } from "@/components/ui/Tabs";
import { SkeletonCard } from "@/components/ui/Skeleton";
import type { NotificationType } from "@/types";
import {
  selectUnreadNotificationCount,
  useNotificationStore,
} from "@/stores/notificationStore";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type FilterValue = "all" | "unread" | "draws" | "messages" | "payments";

export default function Notifications() {
  const notifications = useNotificationStore((s) => s.notifications);
  const loading = useNotificationStore((s) => s.loading);
  const unreadCount = useNotificationStore(selectUnreadNotificationCount);
  const markRead = useNotificationStore((s) => s.markRead);
  const markAllRead = useNotificationStore((s) => s.markAllRead);
  const remove = useNotificationStore((s) => s.remove);

  const [filter, setFilter] = useState<FilterValue>("all");

  const tabs: TabOption<FilterValue>[] = [
    { value: "all", label: "All", badge: notifications.length },
    { value: "unread", label: "Unread", badge: unreadCount },
    { value: "draws", label: "Groups & Draws" },
    { value: "messages", label: "Messages" },
    { value: "payments", label: "Payments" },
  ];

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (filter === "unread") return !n.read;
      if (filter === "draws") {
        return (
          n.type === "group_joined" ||
          n.type === "deadline_approaching" ||
          n.type === "draw_complete" ||
          n.type === "assignment_ready" ||
          n.type === "exchange_approaching"
        );
      }
      if (filter === "messages") return n.type === "new_message";
      if (filter === "payments") return n.type === "payment_verified";
      return true;
    });
  }, [notifications, filter]);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-7">
      <PageHeader
        title="Notifications"
        subtitle="Stay up to date with draws, deadlines, anonymous messages, and payment checks."
        actions={
          unreadCount > 0 ? (
            <Button
              variant="outline"
              size="sm"
              icon={<CheckCheck size={15} />}
              onClick={markAllRead}
            >
              Mark all as read
            </Button>
          ) : null
        }
      />

      <Tabs
        options={tabs}
        value={filter}
        onChange={setFilter}
        ariaLabel="Filter notifications"
      />

      {loading ? (
        <div className="space-y-3">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Bell size={24} />}
          title={
            filter === "unread"
              ? "You're all caught up"
              : "No notifications in this view"
          }
          description={
            filter === "unread"
              ? "Every notification has been read."
              : "Draws, anonymous chat replies, and payment updates will appear here."
          }
        />
      ) : (
        <ul className="space-y-3" aria-label="Notification list">
          {filtered.map((item, idx) => (
            <motion.li
              key={item.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: Math.min(idx * 0.03, 0.2) }}
              className={cn(
                "flex flex-col justify-between gap-4 rounded-2xl border p-5 transition-colors sm:flex-row sm:items-center",
                item.read
                  ? "border-beige-dark/60 bg-white/55"
                  : "border-wine/30 bg-white shadow-soft"
              )}
            >
              <div className="flex items-start gap-3.5">
                <span
                  className={cn(
                    "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                    item.read
                      ? "bg-beige/60 text-charcoal-soft"
                      : "bg-wine/10 text-wine"
                  )}
                >
                  <NotificationIcon type={item.type} />
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-charcoal">
                      {item.title}
                    </h2>
                    {!item.read && <Badge variant="wine">New</Badge>}
                  </div>
                  <p className="text-sm leading-relaxed text-charcoal-soft">
                    {item.message}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs text-charcoal-faint">
                    <span>{relativeTime(item.createdAt)}</span>
                    {item.actionUrl && (
                      <Link
                        to={item.actionUrl}
                        onClick={() => {
                          if (!item.read) markRead(item.id);
                        }}
                        className="font-medium text-wine hover:underline"
                      >
                        Open details
                      </Link>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                {!item.read && (
                  <button
                    type="button"
                    onClick={() => markRead(item.id)}
                    aria-label={`Mark "${item.title}" as read`}
                    className="inline-flex items-center gap-1 rounded-lg border border-beige-dark/70 px-2.5 py-1.5 text-xs font-medium text-charcoal-soft transition-colors hover:bg-beige/50 hover:text-charcoal"
                  >
                    <Check size={13} aria-hidden="true" />
                    Read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => remove(item.id)}
                  aria-label={`Delete "${item.title}"`}
                  className="rounded-lg p-1.5 text-charcoal-faint transition-colors hover:bg-wine/10 hover:text-wine"
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NotificationIcon({ type }: { type: NotificationType }) {
  switch (type) {
    case "group_joined":
      return <UsersRound size={17} aria-hidden="true" />;
    case "deadline_approaching":
    case "exchange_approaching":
      return <CalendarClock size={17} aria-hidden="true" />;
    case "draw_complete":
      return <Shuffle size={17} aria-hidden="true" />;
    case "assignment_ready":
      return <Gift size={17} aria-hidden="true" />;
    case "new_message":
      return <MessageCircle size={17} aria-hidden="true" />;
    case "payment_verified":
      return <Wallet size={17} aria-hidden="true" />;
  }
}
