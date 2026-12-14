import { cn } from "@/lib/utils";

type AvatarSize = "sm" | "md" | "lg" | "xl";

const sizes: Record<AvatarSize, string> = {
  sm: "h-7 w-7 text-xs",
  md: "h-9 w-9 text-sm",
  lg: "h-12 w-12 text-base",
  xl: "h-16 w-16 text-xl",
};

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: AvatarSize;
  tone?: "wine" | "forest" | "beige";
  className?: string;
}

const tones = {
  wine: "bg-wine text-cream",
  forest: "bg-forest text-cream",
  beige: "bg-beige text-charcoal border border-beige-dark",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

export function Avatar({
  name,
  src,
  size = "md",
  tone = "forest",
  className,
}: AvatarProps) {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn(
          "shrink-0 rounded-full border border-beige-dark/60 object-cover",
          sizes[size],
          className
        )}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold",
        sizes[size],
        tones[tone],
        className
      )}
    >
      {getInitials(name)}
    </span>
  );
}
