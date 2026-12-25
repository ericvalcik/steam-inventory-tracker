import { createHash, timingSafeEqual } from "node:crypto";

/** Compares two strings without leaking, through timing, how much of them matches. */
export function safeEqual(a: string, b: string): boolean {
  // Hashing first gives both sides the same length, which timingSafeEqual needs.
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/**
 * Whether the `auth` cookie's value lets the visitor in. Without AUTH_TOKEN
 * nobody gets in, except under `next dev`, where sign-in is optional.
 */
export function isAuthorized(cookie: string | undefined): boolean {
  const token = process.env.AUTH_TOKEN;
  if (!token) {
    if (process.env.NODE_ENV === "development") return true;
    console.error("[auth] AUTH_TOKEN is not set, denying access");
    return false;
  }
  return cookie !== undefined && safeEqual(cookie, token);
}

/** Whether an Authorization header carries CRON_SECRET. Denies when it's unset. */
export function isCronAuthorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[auth] CRON_SECRET is not set, denying access");
    return false;
  }
  return header !== null && safeEqual(header, `Bearer ${secret}`);
}
