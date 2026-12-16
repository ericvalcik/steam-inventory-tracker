"use client";

import ItemName from "./ItemName";
import LentTag from "./LentTag";
import BuyPriceInput from "./BuyPriceInput";
import type { InventoryItem } from "./InventoryTable";
import { formatPrice } from "@/lib/format";

interface Props {
  item: InventoryItem;
  isEvenRow: boolean;
  onSelect: () => void;
}

export default function InventoryRow({ item, isEvenRow, onSelect }: Props) {
  return (
    <tr
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      tabIndex={0}
      aria-label={`View details for ${item.marketHashName}`}
      className={`cursor-pointer border-b border-zinc-100 dark:border-zinc-800/50 last:border-0 hover:bg-zinc-100 dark:hover:bg-zinc-800/50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500 ${
        isEvenRow
          ? "bg-white dark:bg-zinc-950"
          : "bg-zinc-50 dark:bg-zinc-900/50"
      }`}
    >
      <td className="px-4 py-2">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.imageSrc}
            alt={item.name}
            width={32}
            height={32}
            className="shrink-0"
          />
          <ItemName name={item.marketHashName} />
          {item.lent && <LentTag />}
        </div>
      </td>
      <td className="px-4 py-2 text-zinc-500 whitespace-nowrap">
        {item.firstSeen ?? "—"}
      </td>
      {/* The buy-price form is interactive on its own — clicks here must not open the modal. */}
      <td
        className="px-4 py-2"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <BuyPriceInput
          assetid={item.assetid}
          initialCents={item.buyCents}
          manuallySet={item.manuallySet}
        />
      </td>
      <td className="px-4 py-2 text-right font-medium text-emerald-500">
        {formatPrice(item.priceCents)}
      </td>
    </tr>
  );
}
