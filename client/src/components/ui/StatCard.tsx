import type { ReactNode } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: number | string;
  icon: ReactNode;
  hint?: string;
  tone?: "wine" | "forest" | "beige";
  delay?: number;
}

const tones = {
  wine: "bg-wine/10 text-wine",
  forest: "bg-forest/10 text-forest",
  beige: "bg-beige/60 text-charcoal-soft",
};

export function StatCard({
  label,
  value,
  icon,
  hint,
  tone = "wine",
  delay = 0,
}: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="rounded-2xl border border-beige-dark/60 bg-white/60 p-5 shadow-soft transition-shadow hover:shadow-card"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-charcoal-soft">
            {label}
          </p>
          <p className="mt-2 font-display text-3xl font-semibold text-charcoal">
            {value}
          </p>
          {hint && <p className="mt-1 text-xs text-charcoal-faint">{hint}</p>}
        </div>
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            tones[tone]
          )}
        >
          {icon}
        </span>
      </div>
    </motion.div>
  );
}
