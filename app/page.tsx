export const dynamic = "force-dynamic";

import InventoryChart from "./components/InventoryChart";
import InventoryTable, {
  type InventoryItem,
} from "./components/InventoryTable";
import {
  getLatestInventory,
  getPortfolioHistory,
  getFirstSeenDates,
  getInvestedHistory,
  getBuyPrices,
} from "@/lib/db/queries";
import { investedCentsFor, isUnknownBuyPrice } from "@/lib/buyPrice";
import { STEAM_ID } from "@/lib/inventory";
import { LENT_ASSET_IDS } from "@/lib/lent";
import { formatPrice } from "@/lib/format";

function getIconUrl(iconUrl: string) {
  return `https://community.akamai.steamstatic.com/economy/image/${iconUrl}/96fx96f`;
}

export default async function Home() {
  const [items, portfolioHistory, investedHistory, firstSeenDates, buyPrices] =
    await Promise.all([
      getLatestInventory(STEAM_ID),
      getPortfolioHistory(STEAM_ID),
      getInvestedHistory(STEAM_ID),
      getFirstSeenDates(STEAM_ID),
      getBuyPrices(STEAM_ID),
    ]);

  const pricedItems = items.filter((item) => item.priceCents !== null);

  const tableItems: InventoryItem[] = pricedItems.map((item) => {
    const buyEntry = buyPrices.get(item.assetid);
    return {
      assetid: item.assetid,
      marketHashName: item.marketHashName,
      name: item.name,
      imageSrc: getIconUrl(item.iconUrl),
      priceCents: item.priceCents!,
      buyCents: isUnknownBuyPrice(buyEntry)
        ? null
        : (buyEntry?.buyCents ?? item.priceCents!),
      manuallySet: buyEntry?.manuallySet ?? false,
      firstSeen: firstSeenDates.get(item.assetid) ?? null,
      lent: LENT_ASSET_IDS.includes(item.assetid),
    };
  });

  const investedByDate = new Map(investedHistory.map((p) => [p.date, p.value]));
  const chartData = portfolioHistory.map((p) => ({
    date: p.date,
    value: p.value,
    invested: investedByDate.get(p.date),
  }));

  const totalCents = items.reduce(
    (acc, item) => acc + (item.priceCents ?? 0) * item.amount,
    0,
  );

  const totalInvestedCents = pricedItems.reduce((acc, item) => {
    const buyCents = investedCentsFor(
      buyPrices.get(item.assetid),
      item.priceCents,
    );
    return acc + buyCents * item.amount;
  }, 0);

  const totalPnlCents = totalCents - totalInvestedCents;

  const dailyPnlCents =
    portfolioHistory.length >= 2
      ? portfolioHistory[portfolioHistory.length - 1].value -
        portfolioHistory[portfolioHistory.length - 2].value
      : 0;

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 md:p-8 px-4 py-8">
      <main className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-black dark:text-white mb-1">
              CS2 Inventory
            </h1>
            <p className="text-sm text-zinc-500">{items.length} items</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-zinc-500 uppercase tracking-wide mb-0.5">
                Total Value
              </p>
              <div className="flex items-center gap-3 justify-end">
                <div className="text-right text-xs">
                  <p className="text-zinc-500">
                    PnL:{" "}
                    <span
                      className={
                        totalPnlCents >= 0 ? "text-emerald-500" : "text-red-500"
                      }
                    >
                      {totalPnlCents >= 0 ? "+" : ""}
                      {formatPrice(totalPnlCents)}
                    </span>
                  </p>
                  <p className="text-zinc-500">
                    Daily:{" "}
                    <span
                      className={
                        dailyPnlCents >= 0 ? "text-emerald-500" : "text-red-500"
                      }
                    >
                      {dailyPnlCents >= 0 ? "+" : ""}
                      {formatPrice(dailyPnlCents)}
                    </span>
                  </p>
                </div>
                <p className="text-2xl font-semibold text-emerald-500">
                  {formatPrice(totalCents)}
                </p>
              </div>
            </div>
          </div>
        </div>

        <InventoryChart data={chartData} />

        <InventoryTable items={tableItems} />
      </main>
    </div>
  );
}
