import { NextRequest, NextResponse } from "next/server";
import { eq, and, count } from "drizzle-orm";
import { isCronAuthorized } from "@/lib/auth";
import { investedCentsFor } from "@/lib/buyPrice";
import { db } from "@/lib/db";
import { inventorySnapshots, itemBuyPrices } from "@/lib/db/schema";
import { getLastSnapshotRows, recalculateInvested } from "@/lib/db/queries";
import { getInventory, getPriceMap, STEAM_ID, type InventoryItem } from "@/lib/inventory";
import { LENT_ASSET_IDS } from "@/lib/lent";
import { FirecrawlFetchError } from "@/lib/firecrawl";

// Two Firecrawl scrapes, measured at ~2s each, plus the DB work. 60s is the
// real ceiling for the whole request — scrapeJson's own 60s timeout never
// fires before this does.
export const maxDuration = 60;

// Lent items that Steam no longer lists, rebuilt from their last snapshot row.
async function getMissingLentItems(steamItems: InventoryItem[]): Promise<InventoryItem[]> {
  const present = new Set(steamItems.map((i) => i.assetid));
  const rows = await getLastSnapshotRows(
    STEAM_ID,
    LENT_ASSET_IDS.filter((id) => !present.has(id))
  );
  return rows.map((row) => ({
    assetid: row.assetid,
    classid: row.classid,
    instanceid: row.instanceid,
    name: row.name,
    market_hash_name: row.marketHashName,
    icon_url: row.iconUrl,
    tradable: row.tradable,
    marketable: row.marketable,
    tags: [],
    amount: row.amount,
  }));
}

export async function GET(req: NextRequest) {
  if (!isCronAuthorized(req.headers.get("authorization"))) {
    console.error("[cron] Unauthorized request");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dry = req.nextUrl.searchParams.get("dry") === "true";
  const force = req.nextUrl.searchParams.get("force") === "true";
  const todayStr = new Date().toISOString().slice(0, 10);
  const yesterdayStr = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  console.log(`[cron] Starting inventory snapshot for ${todayStr} (dry=${dry}, force=${force})`);

  try {
    // Idempotency guard (skipped in dry run or force mode)
    const [{ value: existing }] = dry || force
      ? [{ value: 0 }]
      : await db
          .select({ value: count() })
          .from(inventorySnapshots)
          .where(
            and(
              eq(inventorySnapshots.snapshotDate, todayStr),
              eq(inventorySnapshots.steamId, STEAM_ID)
            )
          );

    if (existing > 0) {
      console.log(`[cron] Already ran for ${todayStr}, skipping`);
      return NextResponse.json({ status: "already_ran", date: todayStr });
    }

    // Fetch inventory + prices in parallel
    console.log("[cron] Fetching inventory and price map...");
    const [steamItems, priceMap] = await Promise.all([
      getInventory(),
      getPriceMap(),
    ]);
    // An empty response means the fetch went wrong. Recording it would save a
    // bogus day with nothing invested.
    if (steamItems.length === 0) {
      throw new Error("Steam returned no items, nothing recorded");
    }
    const lentItems = await getMissingLentItems(steamItems);
    const items = [...steamItems, ...lentItems];
    console.log(`[cron] Fetched ${steamItems.length} items, ${priceMap.size} prices`);
    if (lentItems.length > 0) {
      console.log("[cron] Carrying forward lent items:", lentItems.map((i) => i.market_hash_name));
    }
    console.log("[cron] Inventory:", items.map((i) => i.market_hash_name));

    const itemsWithoutPrice = items.filter((i) => !priceMap.has(i.market_hash_name));
    if (itemsWithoutPrice.length > 0) {
      console.warn("[cron] Items with no market price:", itemsWithoutPrice.map((i) => i.market_hash_name));
    }

    // Fetch yesterday's assetids for acquired/lost diff
    console.log(`[cron] Fetching yesterday's snapshot (${yesterdayStr})...`);
    const yesterdayRows = await db
      .select({ assetid: inventorySnapshots.assetid })
      .from(inventorySnapshots)
      .where(
        and(
          eq(inventorySnapshots.snapshotDate, yesterdayStr),
          eq(inventorySnapshots.steamId, STEAM_ID)
        )
      );
    console.log(`[cron] Yesterday had ${yesterdayRows.length} items`);

    const yesterdaySet = new Set(yesterdayRows.map((r) => r.assetid));
    const todaySet = new Set(items.map((i) => i.assetid));

    const acquired = items.filter((i) => !yesterdaySet.has(i.assetid));
    const lostAssetIds = [...yesterdaySet].filter((id) => !todaySet.has(id));

    if (acquired.length > 0) {
      console.log("[cron] Acquired since yesterday:", acquired.map((i) => i.market_hash_name));
    }
    if (lostAssetIds.length > 0) {
      console.log("[cron] Lost since yesterday (assetids):", lostAssetIds);
    }

    // Insert today's snapshot in batches of 100
    const rows = items.map((item) => ({
      snapshotDate: todayStr,
      steamId: STEAM_ID,
      assetid: item.assetid,
      classid: item.classid,
      instanceid: item.instanceid,
      name: item.name,
      marketHashName: item.market_hash_name,
      iconUrl: item.icon_url,
      tradable: item.tradable,
      marketable: item.marketable,
      amount: item.amount,
      priceCents: priceMap.get(item.market_hash_name) ?? null,
    }));

    // Auto-set buy prices for items that don't have an entry yet. Items without
    // a market price today are left out, so they get the first price that shows up.
    console.log("[cron] Loading existing buy prices...");
    const buyPriceRows = await db
      .select()
      .from(itemBuyPrices)
      .where(eq(itemBuyPrices.steamId, STEAM_ID));
    console.log(`[cron] Found ${buyPriceRows.length} existing buy price entries`);

    const buyPriceByAssetid = new Map(buyPriceRows.map((r) => [r.assetid, r]));

    const autoPriceValues = items.flatMap((item) => {
      const buyCents = priceMap.get(item.market_hash_name);
      if (!buyCents || buyPriceByAssetid.has(item.assetid)) return [];
      return [{ steamId: STEAM_ID, assetid: item.assetid, buyCents, manuallySet: false }];
    });
    console.log(`[cron] Auto-pricing ${autoPriceValues.length} new items (no existing entry)`);

    // Invested = sum of buy prices for all items currently owned
    let investedCents = items.reduce((acc, item) => {
      const buyCents = investedCentsFor(
        buyPriceByAssetid.get(item.assetid),
        priceMap.get(item.market_hash_name),
      );
      return acc + buyCents * item.amount;
    }, 0);

    if (!dry) {
      const batchSize = 100;
      console.log(`[cron] Inserting ${rows.length} snapshot rows in batches of ${batchSize}...`);
      for (let i = 0; i < rows.length; i += batchSize) {
        await db
          .insert(inventorySnapshots)
          .values(rows.slice(i, i + batchSize))
          .onConflictDoNothing();
      }
      console.log("[cron] Snapshot rows inserted");

      // Upsert auto-priced items (skip if manually set)
      if (autoPriceValues.length > 0) {
        console.log(`[cron] Upserting ${autoPriceValues.length} auto buy prices...`);
        for (let i = 0; i < autoPriceValues.length; i += batchSize) {
          await db
            .insert(itemBuyPrices)
            .values(autoPriceValues.slice(i, i + batchSize))
            .onConflictDoNothing();
        }
        console.log("[cron] Buy prices upserted");
      }

      console.log("[cron] Recording invested history...");
      // Counted from the saved rows, not today's fetch: a forced second run keeps
      // the first run's rows, and the two totals in the chart have to match.
      investedCents =
        (await recalculateInvested(STEAM_ID, [todayStr])).get(todayStr) ?? investedCents;
      console.log("[cron] Done");
    } else {
      console.log("[cron] Dry run — skipping all DB writes");
    }

    console.log(`[cron] Total invested: $${(investedCents / 100).toFixed(2)}`);

    return NextResponse.json({
      dry,
      date: todayStr,
      total: items.length,
      lentItems: lentItems.map((i) => i.market_hash_name),
      acquired: acquired.length,
      lost: lostAssetIds.length,
      acquiredItems: acquired.map((i) => i.market_hash_name),
      lostAssetIds,
      investedCents,
    });
  } catch (err) {
    const kind = err instanceof FirecrawlFetchError ? err.kind : "internal";
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[cron] Fatal error (kind=${kind}):`, message, err instanceof Error ? err.stack : "");
    return NextResponse.json({ error: message, kind }, { status: 500 });
  }
}
