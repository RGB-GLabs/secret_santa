import { useEffect, useState } from "react";
import { getCountdown, type Countdown as CountdownValue } from "@/lib/format";
import { cn } from "@/lib/utils";

interface CountdownProps {
  target: string;
  label?: string;
  className?: string;
}

/** Live ticking countdown to a target date. */
export function Countdown({ target, label, className }: CountdownProps) {
  const [value, setValue] = useState<CountdownValue>(() => getCountdown(target));

  useEffect(() => {
    const timer = window.setInterval(() => setValue(getCountdown(target)), 30_000);
    return () => window.clearInterval(timer);
  }, [target]);

  if (value.expired) {
    return (
      <p className={cn("text-sm font-medium text-charcoal-faint", className)}>
        {label ? `${label}: ` : ""}deadline passed
      </p>
    );
  }

  const parts: string[] = [];
  if (value.days > 0) parts.push(`${value.days}d`);
  if (value.hours > 0) parts.push(`${value.hours}h`);
  parts.push(`${value.minutes}m`);

  return (
    <p className={cn("font-display text-lg font-semibold text-wine", className)}>
      {parts.join(" ")}
      {label && <span className="ml-2 font-sans text-xs font-normal text-charcoal-soft">{label}</span>}
    </p>
  );
}
