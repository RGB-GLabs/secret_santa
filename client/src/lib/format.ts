/** Date and duration formatting helpers. */

export function formatDate(iso: string, opts?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...opts,
  }).format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

/** "2026-12-25" for <input type="date">. */
export function toDateInputValue(iso: string): string {
  return iso.slice(0, 10);
}

/** "2026-12-25T20:00" in local timezone for <input type="datetime-local">. */
export function toDateTimeLocalInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromDateTimeInputValue(
  value: string,
  fallbackTime = "23:59"
): string {
  const normalized = value.includes("T") ? value : `${value}T${fallbackTime}`;
  return new Date(normalized).toISOString();
}

export interface Countdown {
  days: number;
  hours: number;
  minutes: number;
  expired: boolean;
}

export function getCountdown(target: string, now = Date.now()): Countdown {
  const diff = new Date(target).getTime() - now;
  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, expired: true };
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor(diff / 3_600_000) % 24,
    minutes: Math.floor(diff / 60_000) % 60,
    expired: false,
  };
}

export function countdownLabel(target: string): string {
  const c = getCountdown(target);
  if (c.expired) return "Passed";
  if (c.days > 0) return `${c.days} day${c.days === 1 ? "" : "s"}`;
  if (c.hours > 0) return `${c.hours} hour${c.hours === 1 ? "" : "s"}`;
  return `${c.minutes} minute${c.minutes === 1 ? "" : "s"}`;
}

export function relativeTime(iso: string, now = Date.now()): string {
  const diff = now - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(iso);
}

export function formatBudget(min: number, max: number, currency = "ETB"): string {
  return `${min.toLocaleString()} – ${max.toLocaleString()} ${currency}`;
}

/** Copy to clipboard with a textarea fallback. Returns success. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}
