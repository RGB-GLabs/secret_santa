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
      <img
        src="/logo.svg"
        alt=""
        className="h-9 w-9 shrink-0 rounded-xl object-contain shadow-soft transition-transform duration-300 group-hover:rotate-6"
      />
      {!compact && (
        <span className="font-display text-lg font-semibold tracking-tight text-charcoal">
          Secret&nbsp;Santa
        </span>
      )}
    </Link>
  );
}
