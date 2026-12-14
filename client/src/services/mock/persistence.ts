/**
 * Tiny localStorage persistence layer shared by the mock services.
 * Each collection lives under a single JSON key and is read/written as a whole.
 */

const PREFIX = "ss_mock_";

export function readCollection<T>(key: string): T[] | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}

export function writeCollection<T>(key: string, items: T[]): void {
  window.localStorage.setItem(PREFIX + key, JSON.stringify(items));
}

export function readValue<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeValue(key: string, value: unknown): void {
  window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
}

export function removeValue(key: string): void {
  window.localStorage.removeItem(PREFIX + key);
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

/** Random, unambiguous invitation code like "K7PM2Q". */
export function generateInvitationCode(length = 6): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < length; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

/** One-time guard so seed data is only written when absent. */
export function seedIfEmpty<T>(key: string, seed: () => T[]): T[] {
  const existing = readCollection<T>(key);
  if (existing !== null) return existing;
  const data = seed();
  writeCollection(key, data);
  return data;
}

/** Clears all Secret Santa mock collections & session keys from storage. */
export function resetAllMockData(): void {
  const keysToRemove: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    if (key && key.startsWith(PREFIX)) keysToRemove.push(key);
  }
  for (const key of keysToRemove) {
    window.localStorage.removeItem(key);
  }
  window.sessionStorage.clear();
}
