export const dynamic = "force-dynamic";

import InventoryChart from "./components/InventoryChart";
import InventoryRow from "./components/InventoryRow";
import {
  getLatestInventory,
  getPortfolioHistory,
  getFirstSeenDates,
  getInvestedHistory,
  getBuyPrices,
} from "@/lib/db/queries";
import { STEAM_ID } from "@/lib/inventory";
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
    const buyEntry = buyPrices.get(item.assetid);
    const buyCents = buyEntry?.buyCents ?? item.priceCents ?? 0;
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

        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900">
                <th className="text-left px-4 py-2 font-medium text-zinc-500">
                  Item
                </th>
                <th className="text-left px-4 py-2 font-medium text-zinc-500">
                  Date Added
                </th>
                <th className="text-right px-4 py-2 font-medium text-zinc-500">
                  Buy Price
                </th>
                <th className="text-right px-4 py-2 font-medium text-zinc-500">
                  Market Price
                </th>
              </tr>
            </thead>
            <tbody>
              {pricedItems.map((item, i) => {
                const buyEntry = buyPrices.get(item.assetid);
                const buyInitialCents =
                  buyEntry?.buyCents ?? item.priceCents ?? 0;
                const isManuallySet = buyEntry?.manuallySet ?? false;
                return (
                  <InventoryRow
                    key={item.assetid}
                    assetid={item.assetid}
                    marketHashName={item.marketHashName}
                    name={item.name}
                    imageSrc={getIconUrl(item.iconUrl)}
                    priceCents={item.priceCents!}
                    buyCents={buyInitialCents}
                    manuallySet={isManuallySet}
                    firstSeen={firstSeenDates.get(item.assetid) ?? null}
                    isEvenRow={i % 2 === 0}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
