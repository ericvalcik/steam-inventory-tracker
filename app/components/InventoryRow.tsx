"use client";

import { useState } from "react";
import ItemName from "./ItemName";
import BuyPriceInput from "./BuyPriceInput";
import ItemDetailModal from "./ItemDetailModal";
import { formatPrice } from "@/lib/format";

interface Props {
  assetid: string;
  marketHashName: string;
  name: string;
  imageSrc: string;
  priceCents: number;
  buyCents: number;
  manuallySet: boolean;
  firstSeen: string | null;
  isEvenRow: boolean;
}

export default function InventoryRow({
  assetid,
  marketHashName,
  name,
  imageSrc,
  priceCents,
  buyCents,
  manuallySet,
  firstSeen,
  isEvenRow,
}: Props) {
  const [open, setOpen] = useState(false);

  return (
    <tr
      onClick={() => setOpen(true)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setOpen(true);
        }
      }}
      tabIndex={0}
      aria-label={`View details for ${marketHashName}`}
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
            src={imageSrc}
            alt={name}
            width={32}
            height={32}
            className="shrink-0"
          />
          <ItemName name={marketHashName} />
        </div>
      </td>
      <td className="px-4 py-2 text-zinc-500 whitespace-nowrap">
        {firstSeen ?? "—"}
      </td>
      {/* The buy-price form is interactive on its own — clicks here must not open the modal. */}
      <td
        className="px-4 py-2"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <BuyPriceInput
          assetid={assetid}
          initialCents={buyCents}
          manuallySet={manuallySet}
        />
      </td>
      <td className="px-4 py-2 text-right font-medium text-emerald-500">
        {formatPrice(priceCents)}
        {/* Mounted only while open so the table doesn't carry a dialog per row.
            Radix portals the dialog itself, so this adds no markup to the cell. */}
        {open && (
          <ItemDetailModal
            open={open}
            onOpenChange={setOpen}
            assetid={assetid}
            marketHashName={marketHashName}
            imageSrc={imageSrc}
            priceCents={priceCents}
            buyCents={buyCents}
            hasBuyPrice={manuallySet}
            firstSeen={firstSeen}
          />
        )}
      </td>
    </tr>
  );
}
