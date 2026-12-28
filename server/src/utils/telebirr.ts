/**
 * Extracts and normalizes a canonical Telebirr transaction ID from user input
 * (raw ID or Telebirr receipt URL) so duplicates cannot bypass uniqueness checks
 * via casing, whitespace, or pasting a receipt link instead of the TXN code.
 */
export function normalizeTelebirrReference(raw: string): string {
  const trimmed = raw.trim();

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const queryCandidate =
        parsed.searchParams.get("trx") ??
        parsed.searchParams.get("transactionNumber") ??
        parsed.searchParams.get("transactionId") ??
        parsed.searchParams.get("ref") ??
        parsed.searchParams.get("id");
      if (queryCandidate && queryCandidate.trim().length >= 5) {
        return queryCandidate.trim().replace(/\s+/g, "").toUpperCase();
      }

      const segments = parsed.pathname.split("/").filter(Boolean);
      const last = segments[segments.length - 1];
      if (last && last.trim().length >= 5) {
        return last.trim().replace(/\s+/g, "").toUpperCase();
      }
    } catch {
      // Fall back to string normalization below if URL parsing fails
    }
  }

  return trimmed.replace(/\s+/g, "").toUpperCase();
}

/**
 * Extracts the trailing 9 digits of an Ethiopian phone number (e.g. +251911223344 -> 911223344)
 * to detect mismatches against unmasked receiverAccount values.
 */
export function normalizeEthiopianAccountDigits(account: string): string {
  const digits = account.replace(/\D/g, "");
  return digits.length >= 9 ? digits.slice(-9) : digits;
}
