import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Bell,
  CalendarClock,
  CheckCheck,
  ChevronDown,
  Download,
  Gift,
  LayoutDashboard,
  LogOut,
  MailOpen,
  MessageCircle,
  Settings,
  ShieldCheck,
  UserRound,
  UsersRound,
  WifiOff,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Logo } from "./Logo";
import { useAuthStore } from "@/stores/authStore";
import { useGroupStore } from "@/stores/groupStore";
import { useChatStore } from "@/stores/chatStore";
import { selectUnreadNotificationCount, useNotificationStore } from "@/stores/notificationStore";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { toast } from "@/stores/toastStore";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { Avatar } from "@/components/ui/Avatar";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const SIDEBAR_ITEMS = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/groups", label: "My Groups", icon: UsersRound },
  { to: "/invitations", label: "Invitations", icon: MailOpen },
  { to: "/chat", label: "Anonymous Chat", icon: MessageCircle },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/profile", label: "Profile", icon: UserRound },
  { to: "/settings", label: "Settings", icon: Settings },
];

const BOTTOM_ITEMS = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/groups", label: "Groups", icon: UsersRound },
  { to: "/invitations", label: "Invites", icon: MailOpen },
  { to: "/notifications", label: "Alerts", icon: Bell },
  { to: "/profile", label: "Profile", icon: UserRound },
];

export function AppLayout() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const initializeGroups = useGroupStore((s) => s.initialize);
  const initializeNotifications = useNotificationStore((s) => s.initialize);
  const refreshChats = useChatStore((s) => s.refresh);
  const resetChats = useChatStore((s) => s.reset);
  const notifications = useNotificationStore((s) => s.notifications);
  const notificationsLoading = useNotificationStore((s) => s.loading);
  const unreadCount = useNotificationStore(selectUnreadNotificationCount);
  const markRead = useNotificationStore((s) => s.markRead);
  const markAllRead = useNotificationStore((s) => s.markAllRead);
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [installDismissed, setInstallDismissed] = useState(false);
  const [online, setOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const { canInstall, promptInstall } = usePwaInstall();
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Load / refresh group, chat, and notification data whenever the signed-in user changes.
  useEffect(() => {
    if (user) {
      initializeGroups();
      void initializeNotifications();
      void refreshChats();
    } else {
      resetChats();
    }
  }, [user, initializeGroups, initializeNotifications, refreshChats, resetChats]);

  // Close dropdowns on outside click.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const handleLogout = async () => {
    await logout();
    toast.info("Signed out", "You have been logged out successfully.");
    navigate("/login");
  };

  const sidebarItems =
    user?.role === "admin"
      ? [
          ...SIDEBAR_ITEMS,
          {
            to: "/admin/payments",
            label: "Registration Payments",
            icon: ShieldCheck,
          },
        ]
      : SIDEBAR_ITEMS;

  return (
    <div className="flex min-h-screen overflow-x-clip bg-cream">
      {/* Desktop sidebar */}
      <aside
        className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-beige-dark/60 bg-beige/30 lg:flex"
        aria-label="Sidebar navigation"
      >
        <div className="flex h-16 items-center border-b border-beige-dark/50 px-6">
          <Logo to="/dashboard" />
        </div>
        <nav className="flex-1 space-y-1 px-4 py-5">
          {sidebarItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  "group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-wine/10 text-wine"
                    : "text-charcoal-soft hover:bg-beige/50 hover:text-charcoal"
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active"
                      className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-full bg-wine"
                      aria-hidden="true"
                    />
                  )}
                  <Icon size={18} aria-hidden="true" />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-beige-dark/50 p-4">
          <div className="rounded-xl border border-beige-dark/60 bg-white/60 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-forest">
              <Gift size={14} aria-hidden="true" />
              Holiday mode
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-charcoal-soft">
              Have a group in mind? Create one and invite your people.
            </p>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-h-screen w-full min-w-0 flex-col lg:pl-64">
        {/* Top header */}
        <header className="sticky top-0 z-20 border-b border-beige-dark/60 bg-cream/90 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
              <Logo to="/dashboard" compact />
              <span className="truncate font-display text-sm font-semibold text-charcoal sm:text-base">
                Secret Santa
              </span>
            </div>
            <p className="hidden items-center gap-2 text-sm text-charcoal-soft lg:flex">
              <CalendarClock size={16} className="text-wine" aria-hidden="true" />
              The season of giving is here
            </p>

            <div className="flex items-center gap-2">
              {/* Notification bell dropdown */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Notifications"
                  aria-haspopup="menu"
                  aria-expanded={notifOpen}
                  className="relative rounded-lg p-2 text-charcoal-soft transition-colors hover:bg-beige/60 hover:text-charcoal"
                >
                  <Bell size={19} />
                  {unreadCount > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-wine px-1 text-[10px] font-semibold text-cream">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  ) : (
                    <NotificationDot />
                  )}
                </button>
                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.98 }}
                      transition={{ duration: 0.16 }}
                      role="menu"
                      className="fixed inset-x-3 top-16 z-40 mt-1 overflow-hidden rounded-2xl border border-beige-dark/70 bg-white shadow-card sm:inset-x-auto sm:absolute sm:right-0 sm:top-full sm:mt-2 sm:w-96"
                    >
                      <div className="flex items-center justify-between border-b border-beige-dark/50 px-4 py-3">
                        <p className="text-sm font-semibold text-charcoal">Notifications</p>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllRead}
                            className="inline-flex items-center gap-1 text-xs font-medium text-wine hover:underline"
                          >
                            <CheckCheck size={13} aria-hidden="true" />
                            Mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 divide-y divide-beige-dark/40 overflow-y-auto">
                        {notificationsLoading && notifications.length === 0 ? (
                          <SkeletonRegion
                            label="Loading notifications"
                            className="space-y-3 px-4 py-4"
                          >
                            {[0, 1, 2].map((i) => (
                              <div key={i} className="space-y-2">
                                <Skeleton className="h-3.5 w-2/3" />
                                <Skeleton className="h-3 w-full" />
                                <Skeleton className="h-2.5 w-16" />
                              </div>
                            ))}
                          </SkeletonRegion>
                        ) : notifications.length === 0 ? (
                          <p className="px-4 py-6 text-center text-xs text-charcoal-soft">
                            You have no notifications yet.
                          </p>
                        ) : (
                          notifications.slice(0, 5).map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                if (!item.read) markRead(item.id);
                                setNotifOpen(false);
                                navigate(item.actionUrl ?? "/notifications");
                              }}
                              className={cn(
                                "flex w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors hover:bg-beige/40",
                                !item.read && "bg-wine/5"
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-xs font-semibold text-charcoal">
                                  {item.title}
                                </span>
                                {!item.read && (
                                  <span
                                    className="h-2 w-2 shrink-0 rounded-full bg-wine"
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                              <p className="line-clamp-2 text-xs text-charcoal-soft">
                                {item.message}
                              </p>
                              <span className="text-[11px] text-charcoal-faint">
                                {relativeTime(item.createdAt)}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                      <div className="border-t border-beige-dark/50 bg-cream/60 px-4 py-2.5 text-center">
                        <Link
                          to="/notifications"
                          onClick={() => setNotifOpen(false)}
                          className="text-xs font-medium text-wine hover:underline"
                        >
                          View all notifications
                        </Link>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Profile dropdown */}
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                  className="flex items-center gap-2 rounded-xl border border-transparent px-2 py-1.5 transition-colors hover:border-beige-dark/60 hover:bg-beige/40"
                >
                  <Avatar
                    name={user?.fullName ?? "Guest"}
                    src={user?.avatarUrl}
                    size="sm"
                    className="h-8 w-8"
                  />
                  <span className="hidden max-w-[12ch] truncate text-sm font-medium text-charcoal sm:block">
                    {user?.fullName?.split(" ")[0] ?? "Guest"}
                  </span>
                  <ChevronDown
                    size={15}
                    className={cn(
                      "text-charcoal-faint transition-transform",
                      profileOpen && "rotate-180"
                    )}
                    aria-hidden="true"
                  />
                </button>
                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.98 }}
                      transition={{ duration: 0.16 }}
                      role="menu"
                      className="absolute right-0 top-full mt-2 w-56 overflow-hidden rounded-xl border border-beige-dark/70 bg-white shadow-card"
                    >
                      <div className="border-b border-beige-dark/50 px-4 py-3">
                        <p className="truncate text-sm font-semibold text-charcoal">
                          {user?.fullName}
                        </p>
                        <p className="truncate text-xs text-charcoal-soft">{user?.email}</p>
                      </div>
                      <div className="p-1.5">
                        <DropdownLink
                          to="/profile"
                          icon={<UserRound size={15} />}
                          onClick={() => setProfileOpen(false)}
                        >
                          Profile
                        </DropdownLink>
                        <DropdownLink
                          to="/settings"
                          icon={<Settings size={15} />}
                          onClick={() => setProfileOpen(false)}
                        >
                          Settings
                        </DropdownLink>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-wine transition-colors hover:bg-wine/10"
                        >
                          <LogOut size={15} aria-hidden="true" />
                          Sign out
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Mobile menu trigger (extra items) */}
              <button
                type="button"
                className="rounded-lg p-2 text-charcoal transition-colors hover:bg-beige/60 lg:hidden"
                aria-label="More navigation"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
              >
                <Settings size={19} />
              </button>
            </div>
          </div>

          {/* Mobile extra nav (chat/profile/settings) */}
          {menuOpen && (
            <nav
              className="grid grid-cols-3 gap-2 border-t border-beige-dark/50 px-3 py-3 lg:hidden"
              aria-label="More navigation"
            >
              <NavLink
                to="/chat"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-beige/50 px-2.5 py-2 text-xs font-medium text-charcoal sm:text-sm"
              >
                <MessageCircle size={15} /> Chat
              </NavLink>
              <NavLink
                to="/profile"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-beige/50 px-2.5 py-2 text-xs font-medium text-charcoal sm:text-sm"
              >
                <UserRound size={15} /> Profile
              </NavLink>
              <NavLink
                to="/settings"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-beige/50 px-2.5 py-2 text-xs font-medium text-charcoal sm:text-sm"
              >
                <Settings size={15} /> Settings
              </NavLink>
            </nav>
          )}
        </header>

        <main className="flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-10">
          {!online && (
            <div
              role="status"
              className="mx-auto mb-5 flex max-w-6xl items-center gap-2.5 rounded-xl border border-wine/30 bg-wine/10 px-4 py-2.5 text-xs font-medium text-wine"
            >
              <WifiOff size={15} aria-hidden="true" />
              You are offline. Reconnect to sync your groups and messages.
            </div>
          )}
          {canInstall && !installDismissed && (
            <div className="mx-auto mb-5 flex max-w-6xl flex-wrap items-center justify-between gap-3 rounded-xl border border-forest/30 bg-forest/10 px-4 py-2.5 text-xs">
              <p className="font-medium text-charcoal">
                Install Secret Santa on your device for quick access and offline caching.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void promptInstall()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3 py-1.5 font-medium text-cream hover:bg-forest-dark"
                >
                  <Download size={13} aria-hidden="true" />
                  Install
                </button>
                <button
                  type="button"
                  onClick={() => setInstallDismissed(true)}
                  aria-label="Dismiss install prompt"
                  className="rounded-lg p-1 text-charcoal-soft hover:bg-beige/60"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-beige-dark/60 bg-cream/95 backdrop-blur-md lg:hidden"
        aria-label="Bottom navigation"
      >
        <ul className="grid grid-cols-5">
          {BOTTOM_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    "flex flex-col items-center gap-1 px-1 py-2.5 text-[10px] font-medium transition-colors sm:text-[11px]",
                    isActive ? "text-wine" : "text-charcoal-faint hover:text-charcoal"
                  )
                }
              >
                <Icon size={20} aria-hidden="true" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

function DropdownLink({
  to,
  icon,
  children,
  onClick,
}: {
  to: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <NavLink
      to={to}
      role="menuitem"
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-charcoal transition-colors hover:bg-beige/60"
    >
      {icon}
      {children}
    </NavLink>
  );
}

/** Notification dot shown when the user has pending invitations. */
function NotificationDot() {
  const invitations = useGroupStore((s) => s.invitations);
  const user = useAuthStore((s) => s.user);
  const pending =
    user &&
    invitations.some(
      (i) =>
        i.inviteeEmail.toLowerCase() === user.email.toLowerCase() &&
        i.status === "pending" &&
        new Date(i.expiresAt) > new Date()
    );
  if (!pending) return null;
  return (
    <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-wine" aria-hidden="true" />
  );
}
