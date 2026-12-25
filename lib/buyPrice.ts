/** $1,000,000. Keeps typos out and the totals inside Postgres' integer range. */
export const MAX_BUY_CENTS = 100_000_000;

export function isValidBuyCents(cents: number): boolean {
  return Number.isInteger(cents) && cents >= 0 && cents <= MAX_BUY_CENTS;
}

export interface BuyPrice {
  buyCents: number;
  manuallySet: boolean;
}

/**
 * True for the $0 the cron used to save when an item had no market price on
 * its first day. It stands for "unknown"; only a $0 set by hand is a real price.
 */
export function isUnknownBuyPrice(entry: BuyPrice | undefined): boolean {
  return entry !== undefined && entry.buyCents === 0 && !entry.manuallySet;
}

/**
 * What an item counts for in the invested total. Without a known buy price
 * that's its market price, so it adds nothing to profit.
 */
export function investedCentsFor(
  entry: BuyPrice | undefined,
  marketCents: number | null | undefined,
): number {
  if (entry && !isUnknownBuyPrice(entry)) return entry.buyCents;
  return marketCents ?? 0;
}
