"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import LentTag from "./LentTag";
import ItemPriceChart, { type PricePoint } from "./ItemPriceChart";
import { getItemPriceHistory } from "@/app/actions/getItemPriceHistory";
import type { InventoryItem } from "./InventoryTable";
import { formatPrice } from "@/lib/format";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: InventoryItem;
}

function Stat({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg bg-zinc-100 dark:bg-zinc-800/50 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wide text-zinc-500 mb-0.5">
        {label}
      </p>
      <p className="text-sm font-semibold">{children}</p>
    </div>
  );
}

export default function ItemDetailModal({ open, onOpenChange, item }: Props) {
  const {
    assetid,
    marketHashName,
    imageSrc,
    priceCents,
    // `buyCents` is only a real cost basis when `manuallySet` — otherwise the
    // table prefills it with the market price and nothing is on record. Null
    // means the price is unknown.
    buyCents,
    manuallySet: hasBuyPrice,
    firstSeen,
    lent,
  } = item;
  const [history, setHistory] = useState<PricePoint[] | null>(null);

  // Loaded from the database the first time the modal opens for this item.
  useEffect(() => {
    if (!open || history !== null) return;
    let cancelled = false;
    getItemPriceHistory(assetid).then((rows) => {
      if (!cancelled) setHistory(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [open, history, assetid]);

  const pnlCents = priceCents - (buyCents ?? 0);
  const pnlPercent = buyCents ? (pnlCents / buyCents) * 100 : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageSrc}
              alt={marketHashName}
              width={48}
              height={48}
              className="shrink-0"
            />
            <div>
              <DialogTitle>{marketHashName}</DialogTitle>
              <div className="flex items-center gap-2">
                <DialogDescription>Added {firstSeen ?? "—"}</DialogDescription>
                {lent && <LentTag />}
              </div>
            </div>
          </div>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label="Buy Price">
            {hasBuyPrice && buyCents !== null ? (
              <span className="text-indigo-400">{formatPrice(buyCents)}</span>
            ) : (
              <span className="text-zinc-500 font-normal text-xs">
                {buyCents === null ? "Unknown" : "Not set"}
              </span>
            )}
          </Stat>
          <Stat label="Market Price">
            <span className="text-emerald-500">{formatPrice(priceCents)}</span>
          </Stat>
          <Stat label="PnL">
            {hasBuyPrice ? (
              <span
                className={pnlCents >= 0 ? "text-emerald-500" : "text-red-500"}
              >
                {pnlCents >= 0 ? "+" : ""}
                {formatPrice(pnlCents)}{" "}
                <span className="text-xs font-normal">
                  ({pnlCents >= 0 ? "+" : ""}
                  {pnlPercent.toFixed(1)}%)
                </span>
              </span>
            ) : (
              <span className="text-zinc-500 font-normal text-xs">—</span>
            )}
          </Stat>
        </div>

        {history === null ? (
          <div className="flex h-[236px] items-center justify-center text-xs text-zinc-500">
            Loading price history…
          </div>
        ) : (
          <ItemPriceChart
            data={history}
            buyCents={hasBuyPrice ? (buyCents ?? undefined) : undefined}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
