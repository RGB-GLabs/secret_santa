import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Spinner } from "./Spinner";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wine disabled:pointer-events-none disabled:opacity-55 select-none";

const variants: Record<Variant, string> = {
  primary:
    "bg-wine text-cream shadow-soft hover:bg-wine-dark active:scale-[0.98]",
  secondary:
    "bg-forest text-cream shadow-soft hover:bg-forest-dark active:scale-[0.98]",
  outline:
    "border border-beige-dark bg-cream text-charcoal hover:border-wine hover:text-wine active:scale-[0.98]",
  ghost:
    "text-charcoal hover:bg-beige/60 active:scale-[0.98]",
  danger:
    "bg-transparent text-wine border border-wine/40 hover:bg-wine hover:text-cream active:scale-[0.98]",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-13 px-7 text-base",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { variant = "primary", size = "md", loading = false, icon, iconRight, className, children, disabled, ...props },
    ref
  ) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {loading ? <Spinner size={size === "sm" ? 16 : 18} /> : icon}
      {children}
      {!loading && iconRight}
    </button>
  )
);
Button.displayName = "Button";

const linkBase = base;

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  children,
  icon,
  iconRight,
  ...props
}: LinkProps & {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  iconRight?: ReactNode;
}) {
  return (
    <Link
      className={cn(linkBase, variants[variant], sizes[size], className)}
      {...props}
    >
      {icon}
      {children}
      {iconRight}
    </Link>
  );
}
