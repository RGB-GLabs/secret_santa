import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type BadgeVariant = "wine" | "forest" | "beige" | "charcoal" | "outline";

const variants: Record<BadgeVariant, string> = {
  wine: "bg-wine/10 text-wine border-wine/20",
  forest: "bg-forest/10 text-forest border-forest/25",
  beige: "bg-beige/60 text-charcoal-soft border-beige-dark/70",
  charcoal: "bg-charcoal text-cream border-charcoal",
  outline: "bg-transparent text-charcoal-soft border-beige-dark",
};

interface BadgeProps {
  variant?: BadgeVariant;
  className?: string;
  children: ReactNode;
}

export function Badge({ variant = "beige", className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
