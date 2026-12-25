"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { and, eq } from "drizzle-orm";
import { isAuthorized } from "@/lib/auth";
import { isValidBuyCents } from "@/lib/buyPrice";
import { db } from "@/lib/db";
import { recalculateInvested } from "@/lib/db/queries";
import { inventorySnapshots, itemBuyPrices } from "@/lib/db/schema";
import { STEAM_ID } from "@/lib/inventory";

export async function updateBuyPrice(assetid: string, buyCents: number) {
  if (!isAuthorized((await cookies()).get("auth")?.value)) {
    throw new Error("Unauthorized");
  }
  if (!isValidBuyCents(buyCents)) {
    throw new Error("Invalid buy price");
  }

  // Upsert the buy price
  await db
    .insert(itemBuyPrices)
    .values({ steamId: STEAM_ID, assetid, buyCents, manuallySet: true })
    .onConflictDoUpdate({
      target: [itemBuyPrices.steamId, itemBuyPrices.assetid],
      set: { buyCents, manuallySet: true, updatedAt: new Date() },
    });

  // Find all dates where this asset appeared
  const affectedDates = await db
    .selectDistinct({ snapshotDate: inventorySnapshots.snapshotDate })
    .from(inventorySnapshots)
    .where(
      and(
        eq(inventorySnapshots.steamId, STEAM_ID),
        eq(inventorySnapshots.assetid, assetid)
      )
    );

  await recalculateInvested(STEAM_ID, affectedDates.map((r) => r.snapshotDate));

  revalidatePath("/");
}
