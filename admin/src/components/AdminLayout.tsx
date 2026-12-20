import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  Activity,
  Gift,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UsersRound,
  Wallet,
  X,
} from "lucide-react";
import { useAdminAuth } from "@/context/AuthContext";

const NAV_ITEMS = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  {
    to: "/registration-payments",
    label: "30 ETB Verifications",
    icon: Wallet,
  },
  { to: "/groups", label: "Groups & Fees", icon: UsersRound },
  { to: "/system", label: "System Health", icon: Activity },
];

export function AdminLayout() {
  const { admin, logout } = useAdminAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-cream text-charcoal">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-beige-dark/60 bg-beige/30 lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-beige-dark/50 px-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-wine text-cream shadow-soft">
            <Gift size={18} />
          </span>
          <div className="min-w-0">
            <p className="font-display text-base font-semibold leading-tight text-charcoal">
              Secret Santa
            </p>
            <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-wine">
              <ShieldCheck size={11} />
              Admin Portal
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Admin navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-wine text-cream shadow-soft"
                    : "text-charcoal-soft hover:bg-beige/60 hover:text-charcoal"
                }`
              }
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-beige-dark/50 p-4">
          <div className="rounded-xl border border-beige-dark/60 bg-white/75 p-3">
            <p className="truncate text-xs font-semibold text-charcoal">
              {admin?.firstName} {admin?.lastName}
            </p>
            <p className="truncate text-[11px] text-charcoal-soft">
              {admin?.email}
            </p>
            <button
              type="button"
              onClick={() => void logout()}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-wine/30 px-3 py-1.5 text-xs font-medium text-wine transition-colors hover:bg-wine/10"
            >
              <LogOut size={13} />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex min-h-screen w-full flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-beige-dark/60 bg-cream/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-wine text-cream">
              <Gift size={16} />
            </span>
            <div>
              <p className="font-display text-sm font-semibold text-charcoal">
                Secret Santa Admin
              </p>
            </div>
          </div>

          <p className="hidden items-center gap-2 text-xs font-medium text-charcoal-soft lg:flex">
            <ShieldCheck size={15} className="text-forest" />
            Standalone Administrator Verification & Monitoring Console
          </p>

          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-forest/30 bg-forest/10 px-3 py-1 text-xs font-semibold text-forest sm:inline-flex">
              ADMIN
            </span>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-beige-dark px-3 py-1.5 text-xs font-medium text-charcoal-soft hover:bg-beige/50 lg:hidden"
            >
              <LogOut size={14} />
              Out
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle admin menu"
              className="rounded-lg p-2 text-charcoal hover:bg-beige/60 lg:hidden"
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </header>

        {mobileOpen && (
          <nav className="grid grid-cols-2 gap-2 border-b border-beige-dark/60 bg-white/80 p-3 lg:hidden">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
                    isActive
                      ? "bg-wine text-cream"
                      : "bg-beige/50 text-charcoal-soft"
                  }`
                }
              >
                <Icon size={15} />
                {label}
              </NavLink>
            ))}
          </nav>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
