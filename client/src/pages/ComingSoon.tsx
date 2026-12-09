import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { Bell, Construction, LayoutDashboard, UserRound, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface ComingSoonProps {
  title: string;
  description: string;
  /** Icon shown in the illustration circle. */
  icon?: "groups" | "profile" | "notifications";
}

const icons = {
  groups: UsersRound,
  profile: UserRound,
  notifications: Bell,
} as const;

export function ComingSoon({ title, description, icon = "groups" }: ComingSoonProps) {
  const Icon = icons[icon];
  return (
    <div className="section-container flex min-h-[60vh] items-center justify-center py-16">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="w-full max-w-lg rounded-2xl border border-beige-dark/60 bg-white/60 p-10 text-center shadow-soft"
      >
        <span
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-beige-dark/50 bg-wine/10 text-wine shadow-soft"
          aria-hidden="true"
        >
          <Icon size={26} strokeWidth={1.6} />
        </span>
        <h1 className="mt-6 font-display text-2xl font-semibold text-charcoal">{title}</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-charcoal-soft">
          {description}
        </p>
        <p className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-forest/25 bg-forest/10 px-3 py-1 text-xs font-medium text-forest">
          <Construction size={12} aria-hidden="true" />
          Under construction — arriving in an upcoming phase
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button
            variant="outline"
            icon={<LayoutDashboard size={16} />}
            onClick={() => window.history.back()}
          >
            Go back
          </Button>
          <Link
            to="/dashboard"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-wine px-5 text-sm font-medium text-cream shadow-soft transition-colors hover:bg-wine-dark"
          >
            Back to dashboard
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
