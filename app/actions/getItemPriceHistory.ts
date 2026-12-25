"use server";

import { cookies } from "next/headers";
import { isAuthorized } from "@/lib/auth";
import { getPriceHistoryForItem, type PortfolioPoint } from "@/lib/db/queries";
import { STEAM_ID } from "@/lib/inventory";

// Loaded lazily when the item-detail modal opens, so the page doesn't ship the
// full history of every item. Reads only from the database.
export async function getItemPriceHistory(
  assetid: string,
): Promise<PortfolioPoint[]> {
  if (!isAuthorized((await cookies()).get("auth")?.value)) {
    throw new Error("Unauthorized");
  }
  return getPriceHistoryForItem(STEAM_ID, assetid);
}
