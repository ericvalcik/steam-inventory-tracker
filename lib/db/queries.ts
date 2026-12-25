import { db } from "@/lib/db";
import { inventorySnapshots, portfolioInvestedHistory, itemBuyPrices } from "@/lib/db/schema";
import { and, asc, desc, eq, inArray, isNotNull, max, min, sql, sum } from "drizzle-orm";

export type InventoryRow = typeof inventorySnapshots.$inferSelect;

export interface PortfolioPoint {
  date: string;
  value: number;
}

// All items for the most recent snapshot date
export async function getLatestInventory(steamId: string): Promise<InventoryRow[]> {
  const latestDateSubquery = db
    .select({ maxDate: max(inventorySnapshots.snapshotDate) })
    .from(inventorySnapshots)
    .where(eq(inventorySnapshots.steamId, steamId));

  return db
    .select()
    .from(inventorySnapshots)
    .where(
      and(
        eq(inventorySnapshots.steamId, steamId),
        eq(inventorySnapshots.snapshotDate, sql`(${latestDateSubquery})`)
      )
    )
    .orderBy(desc(inventorySnapshots.priceCents));
}

// Most recent snapshot row for each of the given assetids
export async function getLastSnapshotRows(
  steamId: string,
  assetids: string[]
): Promise<InventoryRow[]> {
  if (assetids.length === 0) return [];

  return db
    .selectDistinctOn([inventorySnapshots.assetid])
    .from(inventorySnapshots)
    .where(
      and(
        eq(inventorySnapshots.steamId, steamId),
        inArray(inventorySnapshots.assetid, assetids)
      )
    )
    .orderBy(inventorySnapshots.assetid, desc(inventorySnapshots.snapshotDate));
}

// First seen date per assetid (date the item first appeared in a snapshot)
export async function getFirstSeenDates(steamId: string): Promise<Map<string, string>> {
  const rows = await db
    .select({
      assetid: inventorySnapshots.assetid,
      firstSeen: min(inventorySnapshots.snapshotDate),
    })
    .from(inventorySnapshots)
    .where(eq(inventorySnapshots.steamId, steamId))
    .groupBy(inventorySnapshots.assetid);

  return new Map(rows.map((r) => [r.assetid, r.firstSeen ?? ""]));
}

// Buy prices for all items (keyed by assetid)
export async function getBuyPrices(
  steamId: string
): Promise<Map<string, { buyCents: number; manuallySet: boolean }>> {
  const rows = await db
    .select()
    .from(itemBuyPrices)
    .where(eq(itemBuyPrices.steamId, steamId));

  return new Map(rows.map((r) => [r.assetid, { buyCents: r.buyCents, manuallySet: r.manuallySet }]));
}

// Price history for a single item, ordered ASC. Dates without a price are
// skipped so the chart never plots a null point.
export async function getPriceHistoryForItem(
  steamId: string,
  assetid: string
): Promise<PortfolioPoint[]> {
  const rows = await db
    .select({
      date: inventorySnapshots.snapshotDate,
      value: inventorySnapshots.priceCents,
    })
    .from(inventorySnapshots)
    .where(
      and(
        eq(inventorySnapshots.steamId, steamId),
        eq(inventorySnapshots.assetid, assetid),
        isNotNull(inventorySnapshots.priceCents)
      )
    )
    .orderBy(asc(inventorySnapshots.snapshotDate));

  return rows.map((r) => ({ date: r.date, value: r.value! }));
}

// Invested value per day, ordered ASC
export async function getInvestedHistory(steamId: string): Promise<PortfolioPoint[]> {
  const rows = await db
    .select({
      date: portfolioInvestedHistory.snapshotDate,
      value: portfolioInvestedHistory.investedCents,
    })
    .from(portfolioInvestedHistory)
    .where(eq(portfolioInvestedHistory.steamId, steamId))
    .orderBy(asc(portfolioInvestedHistory.snapshotDate));

  return rows.map((r) => ({ date: r.date, value: r.value }));
}

// Portfolio value per day (SUM of priceCents * amount), ordered ASC
export async function getPortfolioHistory(steamId: string): Promise<PortfolioPoint[]> {
  const rows = await db
    .select({
      date: inventorySnapshots.snapshotDate,
      value: sum(sql<number>`${inventorySnapshots.priceCents} * ${inventorySnapshots.amount}`),
    })
    .from(inventorySnapshots)
    .where(
      and(
        eq(inventorySnapshots.steamId, steamId),
        isNotNull(inventorySnapshots.priceCents)
      )
    )
    .groupBy(inventorySnapshots.snapshotDate)
    .orderBy(inventorySnapshots.snapshotDate);

  return rows.map((r) => ({ date: r.date, value: Number(r.value ?? 0) }));
}

// Rebuilds the invested total of the given dates from their saved snapshot rows
// and the current buy prices, and returns the new totals by date. An automatic 0
// means "unknown", so it counts at market price like a missing entry (see
// investedCentsFor in lib/buyPrice.ts).
export async function recalculateInvested(
  steamId: string,
  dates: string[]
): Promise<Map<string, number>> {
  if (dates.length === 0) return new Map();

  const rows = await db
    .select({
      snapshotDate: inventorySnapshots.snapshotDate,
      investedCents: sql`sum(coalesce(case when ${itemBuyPrices.buyCents} > 0 or ${itemBuyPrices.manuallySet} then ${itemBuyPrices.buyCents} end, ${inventorySnapshots.priceCents}, 0) * ${inventorySnapshots.amount})`.mapWith(Number),
    })
    .from(inventorySnapshots)
    .leftJoin(
      itemBuyPrices,
      and(
        eq(itemBuyPrices.steamId, inventorySnapshots.steamId),
        eq(itemBuyPrices.assetid, inventorySnapshots.assetid)
      )
    )
    .where(
      and(
        eq(inventorySnapshots.steamId, steamId),
        inArray(inventorySnapshots.snapshotDate, dates)
      )
    )
    .groupBy(inventorySnapshots.snapshotDate);

  for (const { snapshotDate, investedCents } of rows) {
    await db
      .insert(portfolioInvestedHistory)
      .values({ steamId, snapshotDate, investedCents })
      .onConflictDoUpdate({
        target: [portfolioInvestedHistory.steamId, portfolioInvestedHistory.snapshotDate],
        set: { investedCents },
      });
  }

  return new Map(rows.map((r) => [r.snapshotDate, r.investedCents]));
}
