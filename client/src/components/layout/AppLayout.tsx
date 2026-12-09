import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Bell,
  CalendarClock,
  ChevronDown,
  Gift,
  LayoutDashboard,
  LogOut,
  MailOpen,
  Settings,
  UserRound,
  UsersRound,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Logo } from "./Logo";
import { useAuthStore } from "@/stores/authStore";
import { useGroupStore } from "@/stores/groupStore";
import { toast } from "@/stores/toastStore";
import { cn } from "@/lib/utils";

const SIDEBAR_ITEMS = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/groups", label: "My Groups", icon: UsersRound },
  { to: "/invitations", label: "Invitations", icon: MailOpen },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/profile", label: "Profile", icon: UserRound },
  { to: "/settings", label: "Settings", icon: Settings },
];

const BOTTOM_ITEMS = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/groups", label: "Groups", icon: UsersRound },
  { to: "/invitations", label: "Invites", icon: MailOpen },
  { to: "/notifications", label: "Alerts", icon: Bell },
];

export function AppLayout() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const initializeGroups = useGroupStore((s) => s.initialize);
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // Load / refresh mock group data whenever the signed-in user changes.
  useEffect(() => {
    if (user) initializeGroups();
  }, [user, initializeGroups]);

  // Close the profile dropdown on outside click.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const handleLogout = () => {
    logout();
    toast.info("Signed out", "You have been logged out successfully.");
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen bg-cream">
      {/* Desktop sidebar */}
      <aside
        className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-beige-dark/60 bg-beige/30 lg:flex"
        aria-label="Sidebar navigation"
      >
        <div className="flex h-16 items-center border-b border-beige-dark/50 px-6">
          <Logo to="/dashboard" />
        </div>
        <nav className="flex-1 space-y-1 px-4 py-5">
          {SIDEBAR_ITEMS.map(({ to, label, icon: Icon, end }) => (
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
      <div className="flex min-h-screen w-full flex-col lg:pl-64">
        {/* Top header */}
        <header className="sticky top-0 z-20 border-b border-beige-dark/60 bg-cream/90 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 lg:hidden">
              <Logo to="/dashboard" compact />
              <span className="font-display text-base font-semibold text-charcoal">
                Secret Santa
              </span>
            </div>
            <p className="hidden items-center gap-2 text-sm text-charcoal-soft lg:flex">
              <CalendarClock size={16} className="text-wine" aria-hidden="true" />
              The season of giving is here
            </p>

            <div className="flex items-center gap-2">
              <NavLink
                to="/notifications"
                aria-label="Notifications"
                className="relative rounded-lg p-2 text-charcoal-soft transition-colors hover:bg-beige/60 hover:text-charcoal"
              >
                <Bell size={19} />
                <NotificationDot />
              </NavLink>

              {/* Profile dropdown */}
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                  className="flex items-center gap-2 rounded-xl border border-transparent px-2 py-1.5 transition-colors hover:border-beige-dark/60 hover:bg-beige/40"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-forest text-sm font-semibold text-cream">
                    {user?.fullName?.charAt(0).toUpperCase() ?? "?"}
                  </span>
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

          {/* Mobile extra nav (profile/settings) */}
          {menuOpen && (
            <nav
              className="flex gap-2 border-t border-beige-dark/50 px-4 py-3 lg:hidden"
              aria-label="More navigation"
            >
              <NavLink
                to="/profile"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg bg-beige/50 px-3 py-2 text-sm font-medium text-charcoal"
              >
                <UserRound size={16} /> Profile
              </NavLink>
              <NavLink
                to="/settings"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg bg-beige/50 px-3 py-2 text-sm font-medium text-charcoal"
              >
                <Settings size={16} /> Settings
              </NavLink>
            </nav>
          )}
        </header>

        <main className="flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-beige-dark/60 bg-cream/95 backdrop-blur-md lg:hidden"
        aria-label="Bottom navigation"
      >
        <ul className="grid grid-cols-4">
          {BOTTOM_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors",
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
    <span
      className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-wine"
      aria-hidden="true"
    />
  );
}
