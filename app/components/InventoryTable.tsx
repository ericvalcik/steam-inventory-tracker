"use client";

import { useState } from "react";
import InventoryRow from "./InventoryRow";
import ItemDetailModal from "./ItemDetailModal";

export interface InventoryItem {
  assetid: string;
  marketHashName: string;
  name: string;
  imageSrc: string;
  priceCents: number;
  /** Null when the buy price is unknown. */
  buyCents: number | null;
  manuallySet: boolean;
  firstSeen: string | null;
  lent: boolean;
}

interface Props {
  items: InventoryItem[];
}

export default function InventoryTable({ items }: Props) {
  const [selected, setSelected] = useState<InventoryItem | null>(null);

  return (
    <>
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
            {items.map((item, i) => (
              <InventoryRow
                key={item.assetid}
                item={item}
                isEvenRow={i % 2 === 0}
                onSelect={() => setSelected(item)}
              />
            ))}
          </tbody>
        </table>
      </div>

      {/* One modal for the whole table, mounted outside it. Kept out of the
          rows because React portals bubble events through the React tree: a
          click inside a row-owned dialog would reach that row's onClick and
          immediately reopen the dialog it just closed. */}
      {selected && (
        <ItemDetailModal
          key={selected.assetid}
          open
          onOpenChange={(next) => {
            if (!next) setSelected(null);
          }}
          item={selected}
        />
      )}
    </>
  );
}
