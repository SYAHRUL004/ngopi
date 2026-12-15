"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart3,
  Download,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { ChartBarPoint, SalesBarChart } from "@/components/SalesChart";
import { usePos } from "@/context/PosContext";
import { formatRupiah } from "@/lib/money";
import { buildSalesReportCsv } from "@/lib/receipt";

type PeriodKey = "TODAY" | "YESTERDAY" | "LAST_7" | "MONTH" | "CUSTOM";
type Granularity = "DAILY" | "WEEKLY" | "MONTHLY";

export default function LaporanPage() {
  const { currentUser, orders, showToast } = usePos();
  const isAdmin = currentUser?.role === "ADMIN";

  const [period, setPeriod] = useState<PeriodKey>("LAST_7");
  const [granularity, setGranularity] = useState<Granularity>("DAILY");
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));

  const { start, end, periodLabel } = useMemo(() => {
    const now = new Date();
    const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
    const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

    if (period === "TODAY") {
      return { start: startOfDay(now), end: endOfDay(now), periodLabel: "Hari Ini" };
    }
    if (period === "YESTERDAY") {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      return { start: startOfDay(y), end: endOfDay(y), periodLabel: "Kemarin" };
    }
    if (period === "LAST_7") {
      const s = new Date(now);
      s.setDate(s.getDate() - 6);
      return { start: startOfDay(s), end: endOfDay(now), periodLabel: "7 Hari Terakhir" };
    }
    if (period === "MONTH") {
      const s = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start: startOfDay(s), end: endOfDay(now), periodLabel: "Bulan Ini" };
    }
    return {
      start: new Date(`${customStart}T00:00:00`),
      end: new Date(`${customEnd}T23:59:59`),
      periodLabel: `${customStart} s/d ${customEnd}`,
    };
  }, [period, customStart, customEnd]);

  const scopedOrders = useMemo(() => {
    return orders.filter((o) => {
      if (!isAdmin && currentUser && o.cashier_id && o.cashier_id !== currentUser.id) {
        return false;
      }
      const t = new Date(o.created_at).getTime();
      return t >= start.getTime() && t <= end.getTime();
    });
  }, [orders, start, end, isAdmin, currentUser]);

  const metrics = useMemo(() => {
    const valid = scopedOrders.filter((o) => o.status !== "DIBATALKAN");
    const revenue = valid.reduce((s, o) => s + o.total, 0);
    const totalDiscount = valid.reduce((s, o) => s + o.item_discount + o.order_discount, 0);
    let itemsSold = 0;
    let totalCost = 0;
    let missingCostLines = 0;

    const prodAgg = new Map<
      string,
      { productName: string; categoryName: string; quantity: number; revenue: number }
    >();

    for (const o of valid) {
      for (const it of o.items) {
        itemsSold += it.quantity;
        if (it.cost_price === null || it.cost_price === undefined) {
          missingCostLines++;
        } else {
          totalCost += it.cost_price * it.quantity;
        }
        const net = Math.max(0, it.subtotal - it.discount_amount);
        const cur = prodAgg.get(it.product_name) ?? {
          productName: it.product_name,
          categoryName: it.category_name,
          quantity: 0,
          revenue: 0,
        };
        cur.quantity += it.quantity;
        cur.revenue += net;
        prodAgg.set(it.product_name, cur);
      }
    }

    const cashOrders = valid.filter((o) => o.payment_method === "TUNAI");
    const qrisOrders = valid.filter((o) => o.payment_method === "QRIS");
    const transferOrders = valid.filter((o) => o.payment_method === "TRANSFER");
    const hasCompleteCostData = valid.length > 0 && missingCostLines === 0;

    return {
      orderCount: valid.length,
      revenue,
      itemsSold,
      totalDiscount,
      averageTransaction: valid.length > 0 ? Math.round(revenue / valid.length) : 0,
      hasCompleteCostData,
      estimatedProfit: hasCompleteCostData ? revenue - totalCost : null,
      cashSales: cashOrders.reduce((s, o) => s + o.total, 0),
      cashCount: cashOrders.length,
      qrisSales: qrisOrders.reduce((s, o) => s + o.total, 0),
      qrisCount: qrisOrders.length,
      transferSales: transferOrders.reduce((s, o) => s + o.total, 0),
      transferCount: transferOrders.length,
      topProducts: Array.from(prodAgg.values()).sort((a, b) => b.revenue - a.revenue),
    };
  }, [scopedOrders]);

  const chartPoints = useMemo<ChartBarPoint[]>(() => {
    const validAll = orders.filter((o) => o.status !== "DIBATALKAN");
    const now = new Date();

    if (granularity === "DAILY") {
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(now);
        d.setDate(d.getDate() - (6 - i));
        const key = d.toDateString();
        const dayOrders = validAll.filter((o) => new Date(o.created_at).toDateString() === key);
        return {
          label: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`,
          value: dayOrders.reduce((s, o) => s + o.total, 0),
          count: dayOrders.length,
        };
      });
    }

    if (granularity === "WEEKLY") {
      return Array.from({ length: 4 }, (_, i) => {
        const wEnd = new Date(now);
        wEnd.setDate(wEnd.getDate() - (3 - i) * 7);
        const wStart = new Date(wEnd);
        wStart.setDate(wStart.getDate() - 6);
        wStart.setHours(0, 0, 0, 0);
        wEnd.setHours(23, 59, 59, 999);
        const wOrders = validAll.filter((o) => {
          const t = new Date(o.created_at).getTime();
          return t >= wStart.getTime() && t <= wEnd.getTime();
        });
        return {
          label: `Mg ${String(wStart.getDate()).padStart(2, "0")}/${String(wStart.getMonth() + 1).padStart(2, "0")}`,
          value: wOrders.reduce((s, o) => s + o.total, 0),
          count: wOrders.length,
        };
      });
    }

    return Array.from({ length: 6 }, (_, i) => {
      const mDate = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      const mOrders = validAll.filter((o) => {
        const od = new Date(o.created_at);
        return od.getFullYear() === mDate.getFullYear() && od.getMonth() === mDate.getMonth();
      });
      return {
        label: mDate.toLocaleDateString("id-ID", { month: "short" }),
        value: mOrders.reduce((s, o) => s + o.total, 0),
        count: mOrders.length,
      };
    });
  }, [orders, granularity]);

  const handleExportCsv = () => {
    const csv = buildSalesReportCsv({
      periodLabel,
      revenue: metrics.revenue,
      orderCount: metrics.orderCount,
      itemsSold: metrics.itemsSold,
      averageTransaction: metrics.averageTransaction,
      cashSales: metrics.cashSales,
      qrisSales: metrics.qrisSales,
      transferSales: metrics.transferSales,
      estimatedProfit: metrics.estimatedProfit,
      hasCompleteCostData: metrics.hasCompleteCostData,
      orders: scopedOrders,
      topProducts: metrics.topProducts,
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-angkringan6sks-${period.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Laporan CSV berhasil diunduh!");
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-dark-coffee">Laporan &amp; Analitik Penjualan</h1>
            <p className="text-xs text-muted-gray mt-0.5">
              Analitik omzet, pemisahan laba kotor berdasarkan HPP, rekap metode bayar, dan ekspor CSV cloud.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/cloud" className="rustic-btn-outline text-xs">
              <BarChart3 className="h-4 w-4 text-caramel" />
              MapReduce Lab
            </Link>
            <button onClick={handleExportCsv} className="rustic-btn-primary text-xs">
              <Download className="h-4 w-4" />
              Ekspor CSV
            </button>
          </div>
        </div>

        {/* Period Filter */}
        <div className="rustic-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["TODAY", "Hari Ini"],
                ["YESTERDAY", "Kemarin"],
                ["LAST_7", "7 Hari"],
                ["MONTH", "Bulan Ini"],
                ["CUSTOM", "Custom"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setPeriod(k)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold border transition ${
                  period === k
                    ? "bg-dark-coffee text-warm-cream border-dark-coffee"
                    : "bg-warm-cream text-coffee-brown border-soft-border hover:bg-warm-sand"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {period === "CUSTOM" && (
            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rustic-input py-1.5 text-xs w-auto"
              />
              <span>s/d</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rustic-input py-1.5 text-xs w-auto"
              />
            </div>
          )}
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rustic-card p-5 space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-muted-gray">
              <span>Total Omzet ({periodLabel})</span>
              <Wallet className="h-4 w-4 text-caramel" />
            </div>
            <div className="text-2xl font-extrabold text-dark-coffee">
              {formatRupiah(metrics.revenue)}
            </div>
            <div className="text-[11px] text-muted-gray">
              Diskon diberikan: {formatRupiah(metrics.totalDiscount)}
            </div>
          </div>

          <div className="rustic-card p-5 space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-muted-gray">
              <span>Estimasi Laba Kotor</span>
              <TrendingUp className="h-4 w-4 text-success-green" />
            </div>
            <div className="text-2xl font-extrabold text-success-green">
              {metrics.hasCompleteCostData && metrics.estimatedProfit !== null
                ? formatRupiah(metrics.estimatedProfit)
                : "—"}
            </div>
            <div className="text-[11px] text-muted-gray">
              {metrics.hasCompleteCostData
                ? "100% item memiliki data modal/HPP"
                : "Lengkapi modal/HPP seluruh menu"}
            </div>
          </div>

          <div className="rustic-card p-5 space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-muted-gray">
              <span>Transaksi Valid</span>
              <Receipt className="h-4 w-4 text-info-blue" />
            </div>
            <div className="text-2xl font-extrabold text-dark-coffee">{metrics.orderCount}</div>
            <div className="text-[11px] text-muted-gray">
              Rata-rata: {formatRupiah(metrics.averageTransaction)} / trx
            </div>
          </div>

          <div className="rustic-card p-5 space-y-1">
            <div className="flex items-center justify-between text-xs font-bold text-muted-gray">
              <span>Produk Terjual</span>
              <ShoppingBag className="h-4 w-4 text-coffee-brown" />
            </div>
            <div className="text-2xl font-extrabold text-dark-coffee">{metrics.itemsSold} pcs</div>
            <div className="text-[11px] text-muted-gray">
              Dari {metrics.topProducts.length} variasi menu
            </div>
          </div>
        </div>

        {/* Chart + Payment Methods */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 rustic-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-extrabold text-base text-dark-coffee">Grafik Tren Penjualan</h2>
              <div className="inline-flex rounded-xl border border-soft-border bg-warm-cream p-0.5 text-xs font-bold">
                {(
                  [
                    ["DAILY", "Harian"],
                    ["WEEKLY", "Mingguan"],
                    ["MONTHLY", "Bulanan"],
                  ] as const
                ).map(([g, label]) => (
                  <button
                    key={g}
                    onClick={() => setGranularity(g)}
                    className={`px-3 py-1 rounded-lg transition ${
                      granularity === g ? "bg-dark-coffee text-warm-cream" : "text-muted-gray"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <SalesBarChart points={chartPoints} />
          </div>

          <div className="lg:col-span-4 rustic-card p-5 space-y-4">
            <h2 className="font-extrabold text-base text-dark-coffee">Rekap Metode Pembayaran</h2>
            <div className="space-y-3">
              {[
                { label: "Tunai", total: metrics.cashSales, count: metrics.cashCount, color: "bg-dark-coffee" },
                { label: "QRIS", total: metrics.qrisSales, count: metrics.qrisCount, color: "bg-caramel" },
                { label: "Transfer Bank", total: metrics.transferSales, count: metrics.transferCount, color: "bg-info-blue" },
              ].map((m) => {
                const pct =
                  metrics.revenue > 0 ? Math.round((m.total / metrics.revenue) * 100) : 0;
                return (
                  <div key={m.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-dark-coffee">
                        {m.label} ({m.count}x)
                      </span>
                      <span className="font-extrabold text-coffee-brown">
                        {formatRupiah(m.total)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-warm-sand overflow-hidden">
                      <div className={`h-full rounded-full ${m.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Top Products */}
        <div className="rustic-card p-5 space-y-3">
          <h2 className="font-extrabold text-base text-dark-coffee">Menu Terlaris ({periodLabel})</h2>
          {metrics.topProducts.length === 0 ? (
            <p className="text-xs text-muted-gray py-4">Belum ada transaksi valid di periode ini.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-soft-border text-muted-gray">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Produk</th>
                    <th className="py-2 pr-3">Kategori</th>
                    <th className="py-2 pr-3 text-right">Terjual</th>
                    <th className="py-2 text-right">Omzet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-soft-border">
                  {metrics.topProducts.slice(0, 12).map((p, idx) => (
                    <tr key={p.productName}>
                      <td className="py-2.5 pr-3 font-bold text-muted-gray">{idx + 1}</td>
                      <td className="py-2.5 pr-3 font-bold text-dark-coffee">{p.productName}</td>
                      <td className="py-2.5 pr-3 text-muted-gray">{p.categoryName}</td>
                      <td className="py-2.5 pr-3 text-right font-bold">{p.quantity} pcs</td>
                      <td className="py-2.5 text-right font-extrabold text-coffee-brown">
                        {formatRupiah(p.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
