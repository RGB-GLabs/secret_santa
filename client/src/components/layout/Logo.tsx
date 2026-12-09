import { Gift } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface LogoProps {
  to?: string;
  compact?: boolean;
  className?: string;
}

export function Logo({ to = "/", compact, className }: LogoProps) {
  return (
    <Link
      to={to}
      className={cn("group inline-flex items-center gap-2.5", className)}
      aria-label="Secret Santa home"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-wine text-cream shadow-soft transition-transform duration-300 group-hover:rotate-6">
        <Gift size={18} aria-hidden="true" />
      </span>
      {!compact && (
        <span className="font-display text-lg font-semibold tracking-tight text-charcoal">
          Secret&nbsp;Santa
        </span>
      )}
    </Link>
  );
}
