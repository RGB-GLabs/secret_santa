import { NavLink, useParams } from "react-router-dom";
import {
  CalendarClock,
  Gift,
  ListChecks,
  MailOpen,
  MessageCircle,
  Settings,
  Shuffle,
} from "lucide-react";

const TABS = [
  { segment: "", label: "Overview", icon: CalendarClock, end: true },
  { segment: "participants", label: "Participants", icon: ListChecks },
  { segment: "invitations", label: "Invitations", icon: MailOpen },
  { segment: "draw", label: "Draw", icon: Shuffle },
  { segment: "assignment", label: "Assignment", icon: Gift },
  { segment: "chat", label: "Chat", icon: MessageCircle },
  { segment: "settings", label: "Settings", icon: Settings },
];

const ADMIN_ONLY_SEGMENTS = new Set(["invitations", "draw", "settings"]);

export function GroupTabs({ isAdmin }: { isAdmin: boolean }) {
  const { groupId } = useParams<{ groupId: string }>();
  const visible = isAdmin
    ? TABS
    : TABS.filter((t) => !ADMIN_ONLY_SEGMENTS.has(t.segment));

  return (
    <nav
      aria-label="Group sections"
      className="flex gap-1 overflow-x-auto rounded-xl border border-beige-dark/60 bg-white/50 p-1.5"
    >
      {visible.map(({ segment, label, icon: Icon, end }) => (
        <NavLink
          key={segment || "overview"}
          to={`/groups/${groupId}${segment ? `/${segment}` : ""}`}
          end={end}
          className={({ isActive }) =>
            isActive
              ? "flex shrink-0 items-center gap-1.5 rounded-lg bg-wine px-4 py-2 text-sm font-medium text-cream shadow-soft"
              : "flex shrink-0 items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium text-charcoal-soft transition-colors hover:bg-beige/50 hover:text-charcoal"
          }
        >
          <Icon size={15} aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
