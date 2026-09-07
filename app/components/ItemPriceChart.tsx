"use client";

import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import {
  RANGES,
  type RangeLabel,
  formatDate,
  getFilteredData,
  getXDomain,
  toTimestamp,
} from "@/lib/chart";
import { formatPrice } from "@/lib/format";

export interface PricePoint {
  date: string;
  value: number;
}

interface Props {
  data: PricePoint[];
  // Omitted when no buy price is known, so the reference line is left off
  // rather than drawn at a made-up value.
  buyCents?: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <p className="text-zinc-400 mb-1">{formatDate(label)}</p>
      <p className="font-semibold text-emerald-500">
        {formatPrice(payload[0].value)}
      </p>
    </div>
  );
}

export default function ItemPriceChart({ data, buyCents }: Props) {
  const [range, setRange] = useState<RangeLabel>("7D");

  const selectedDays = RANGES.find((r) => r.label === range)!.days;
  const filtered = getFilteredData(data, selectedDays).map((d) => ({
    ...d,
    ts: toTimestamp(d.date),
  }));

  const xDomain = getXDomain(filtered.map((d) => d.ts));

  // Include the buy price so its reference line is always in view.
  const allValues = [...filtered.map((d) => d.value)];
  if (buyCents !== undefined) allValues.push(buyCents);
  const minValue = Math.min(...allValues);
  const maxValue = Math.max(...allValues);
  const padding = (maxValue - minValue) * 0.1 || maxValue * 0.1 || 1;

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-medium text-zinc-500 uppercase tracking-wide">
          Price History
        </h3>
        <div className="flex gap-1">
          {RANGES.map((r) => (
            <button
              key={r.label}
              onClick={() => setRange(r.label)}
              className={`px-2 py-0.5 text-xs rounded transition-colors ${
                range === r.label
                  ? "bg-zinc-800 text-white"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      {filtered.length === 0 ? (
        <div className="flex h-[200px] items-center justify-center text-xs text-zinc-500">
          No snapshots in this range
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <LineChart
            data={filtered}
            margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
          >
            <XAxis
              dataKey="ts"
              type="number"
              scale="time"
              domain={xDomain}
              tickFormatter={formatDate}
              tick={{ fontSize: 10, fill: "#71717a" }}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tickFormatter={formatPrice}
              tick={{ fontSize: 10, fill: "#71717a" }}
              tickLine={false}
              axisLine={false}
              width={60}
              domain={[minValue - padding, maxValue + padding]}
            />
            <Tooltip content={<CustomTooltip />} />
            {buyCents !== undefined && (
              <ReferenceLine
                y={buyCents}
                stroke="#6366f1"
                strokeDasharray="4 2"
                label={{
                  value: `Buy ${formatPrice(buyCents)}`,
                  position: "insideTopLeft",
                  fontSize: 10,
                  fill: "#6366f1",
                }}
              />
            )}
            <Line
              type="monotone"
              dataKey="value"
              stroke="#10b981"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: "#10b981", strokeWidth: 0 }}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
