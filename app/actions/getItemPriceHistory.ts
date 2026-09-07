"use server";

import { getPriceHistoryForItem, type PortfolioPoint } from "@/lib/db/queries";
import { STEAM_ID } from "@/lib/inventory";

// Loaded lazily when the item-detail modal opens, so the page doesn't ship the
// full history of every item. Reads only from the database.
export async function getItemPriceHistory(
  assetid: string,
): Promise<PortfolioPoint[]> {
  return getPriceHistoryForItem(STEAM_ID, assetid);
}
