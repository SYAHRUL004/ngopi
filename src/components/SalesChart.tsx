"use client";

import React from "react";
import { formatRupiah } from "@/lib/money";

export interface ChartBarPoint {
  label: string;
  value: number;
  count: number;
}

export function SalesBarChart({ points }: { points: ChartBarPoint[] }) {
  const maxVal = Math.max(1, ...points.map((p) => p.value));

  return (
    <div className="w-full">
      <div className="flex items-end gap-2 sm:gap-3 h-52 pt-6 pb-2 px-1">
        {points.map((pt, idx) => {
          const pct = Math.max(4, Math.round((pt.value / maxVal) * 100));
          return (
            <div key={idx} className="group flex-1 flex flex-col items-center justify-end h-full min-w-0">
              <div className="opacity-0 group-hover:opacity-100 transition text-[10px] font-bold text-dark-coffee bg-caramel-tint border border-caramel/30 rounded-lg px-2 py-0.5 mb-1 whitespace-nowrap">
                {formatRupiah(pt.value)} ({pt.count}x)
              </div>
              <div className="w-full flex items-end justify-center h-36">
                <div
                  className="w-full max-w-[44px] rounded-t-xl bg-gradient-to-t from-dark-coffee via-coffee-brown to-caramel transition-all duration-500 group-hover:brightness-110"
                  style={{ height: `${pt.value === 0 ? 4 : pct}%` }}
                  title={`${pt.label}: ${formatRupiah(pt.value)} (${pt.count} transaksi)`}
                />
              </div>
              <div className="mt-2 text-[11px] font-semibold text-muted-gray truncate max-w-full">
                {pt.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
