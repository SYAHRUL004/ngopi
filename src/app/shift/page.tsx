"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  CheckCircle2,
  DoorClosed,
  DoorOpen,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { usePos } from "@/context/PosContext";
import { CashMovementType } from "@/lib/types";
import { calculateExpectedCash } from "@/lib/pricing";
import { formatDateTimeID, formatRupiah } from "@/lib/money";
import {
  addShiftCashMovement,
  closeCashierShift,
  openCashierShift,
} from "@/lib/pos-service";

export default function ShiftPage() {
  const { currentUser, shifts, orders, refreshData, showToast } = usePos();

  const openShift = useMemo(() => shifts.find((s) => s.status === "OPEN") ?? null, [shifts]);
  const closedShifts = useMemo(() => shifts.filter((s) => s.status === "CLOSED"), [shifts]);

  // Open shift state
  const [openingCashText, setOpeningCashText] = useState("200000");

  // Cash movement state
  const [mvType, setMvType] = useState<CashMovementType>("EXPENSE");
  const [mvAmount, setMvAmount] = useState("");
  const [mvNote, setMvNote] = useState("");

  // Close shift state
  const [countedText, setCountedText] = useState("");
  const [closeNote, setCloseNote] = useState("");
  const [busy, setBusy] = useState(false);

  const liveMetrics = useMemo(() => {
    if (!openShift) return null;
    const shiftOrders = orders.filter(
      (o) => o.shift_id === openShift.id && o.status !== "DIBATALKAN"
    );
    const cashSales = shiftOrders
      .filter((o) => o.payment_method === "TUNAI")
      .reduce((s, o) => s + o.total, 0);
    const nonCashSales = shiftOrders
      .filter((o) => o.payment_method !== "TUNAI")
      .reduce((s, o) => s + o.total, 0);
    const cashIn = (openShift.movements ?? [])
      .filter((m) => m.type === "CASH_IN")
      .reduce((s, m) => s + m.amount, 0);
    const cashExpenses = (openShift.movements ?? [])
      .filter((m) => m.type === "EXPENSE")
      .reduce((s, m) => s + m.amount, 0);
    const expectedCash = calculateExpectedCash(
      openShift.opening_cash,
      cashSales,
      cashIn,
      cashExpenses
    );

    return {
      cashSales,
      nonCashSales,
      cashIn,
      cashExpenses,
      expectedCash,
      txCount: shiftOrders.length,
    };
  }, [openShift, orders]);

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setBusy(true);
    const res = await openCashierShift(
      currentUser,
      Math.max(0, Number.parseInt(openingCashText || "0", 10))
    );
    setBusy(false);
    if (!res.ok) return showToast(res.error ?? "Gagal membuka shift.", "error");
    await refreshData();
    showToast("Shift kasir berhasil dibuka!");
  };

  const handleAddMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!openShift || !currentUser) return;
    setBusy(true);
    const res = await addShiftCashMovement(
      openShift.id,
      mvType,
      Number.parseInt(mvAmount || "0", 10),
      mvNote,
      currentUser.name
    );
    setBusy(false);
    if (!res.ok) return showToast(res.error ?? "Gagal mencatat kas.", "error");
    setMvAmount("");
    setMvNote("");
    await refreshData();
    showToast("Mutasi kas berhasil dicatat.");
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!openShift || !liveMetrics || !currentUser) return;
    const counted = Math.max(0, Number.parseInt(countedText || "0", 10));
    setBusy(true);
    const res = await closeCashierShift({
      shift: openShift,
      cashSales: liveMetrics.cashSales,
      nonCashSales: liveMetrics.nonCashSales,
      cashIn: liveMetrics.cashIn,
      cashExpenses: liveMetrics.cashExpenses,
      txCount: liveMetrics.txCount,
      countedCash: counted,
      note: closeNote,
      closedByName: currentUser.name,
      actorRole: currentUser.role,
    });
    setBusy(false);
    if (!res.ok) return showToast(res.error ?? "Gagal menutup shift.", "error");
    setCountedText("");
    setCloseNote("");
    await refreshData();
    showToast("Shift kasir ditutup & rekonsiliasi tersimpan di cloud!");
  };

  const previewDiff =
    liveMetrics && countedText.trim() !== ""
      ? Number.parseInt(countedText, 10) - liveMetrics.expectedCash
      : null;

  return (
    <AppShell>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold text-dark-coffee">Shift Kasir &amp; Rekonsiliasi Kas</h1>
          <p className="text-xs text-muted-gray mt-0.5">
            Rumus otomatis: Kas Seharusnya = Saldo Awal + Penerimaan Tunai + Kas Masuk − Pengeluaran Tunai.
          </p>
        </div>

        {!openShift ? (
          <form onSubmit={handleOpenShift} className="rustic-card p-6 max-w-lg space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-caramel-tint text-coffee-brown flex items-center justify-center">
                <DoorOpen className="h-6 w-6" />
              </div>
              <div>
                <h2 className="font-extrabold text-base text-dark-coffee">Buka Shift Kasir Baru</h2>
                <p className="text-xs text-muted-gray">
                  Masukkan modal laci kasir awal sebelum memulai transaksi.
                </p>
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-dark-coffee">Saldo Awal Laci (Rp)</label>
              <input
                type="number"
                required
                min={0}
                value={openingCashText}
                onChange={(e) => setOpeningCashText(e.target.value)}
                className="rustic-input mt-1 text-base font-extrabold"
              />
            </div>
            <button type="submit" disabled={busy} className="rustic-btn-primary w-full">
              Buka Shift Sekarang
            </button>
          </form>
        ) : (
          liveMetrics && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Active Shift Overview */}
              <div className="lg:col-span-7 space-y-4">
                <div className="rustic-card p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-success-tint text-success-green px-3 py-1 text-xs font-extrabold">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Shift Aktif (#{openShift.id})
                      </span>
                      <div className="text-xs text-muted-gray mt-1.5">
                        Dibuka oleh <strong className="text-dark-coffee">{openShift.opened_by_name}</strong> ·{" "}
                        {formatDateTimeID(openShift.opened_at)}
                      </div>
                    </div>
                    <Wallet className="h-7 w-7 text-caramel" />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div className="rounded-xl bg-warm-cream p-3">
                      <div className="text-muted-gray">Saldo Awal</div>
                      <div className="font-extrabold text-sm mt-0.5">
                        {formatRupiah(openShift.opening_cash)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-warm-cream p-3">
                      <div className="text-muted-gray">Penjualan Tunai</div>
                      <div className="font-extrabold text-sm text-success-green mt-0.5">
                        +{formatRupiah(liveMetrics.cashSales)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-warm-cream p-3">
                      <div className="text-muted-gray">Non-Tunai (QRIS/TF)</div>
                      <div className="font-extrabold text-sm text-info-blue mt-0.5">
                        {formatRupiah(liveMetrics.nonCashSales)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-warm-cream p-3">
                      <div className="text-muted-gray">Kas Masuk</div>
                      <div className="font-extrabold text-sm text-success-green mt-0.5">
                        +{formatRupiah(liveMetrics.cashIn)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-warm-cream p-3">
                      <div className="text-muted-gray">Pengeluaran Tunai</div>
                      <div className="font-extrabold text-sm text-error-red mt-0.5">
                        -{formatRupiah(liveMetrics.cashExpenses)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-dark-coffee text-warm-cream p-3">
                      <div className="text-warm-sand/75">Kas Seharusnya</div>
                      <div className="font-extrabold text-base text-caramel mt-0.5">
                        {formatRupiah(liveMetrics.expectedCash)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Add Cash Movement */}
                <form onSubmit={handleAddMovement} className="rustic-card p-5 space-y-3 text-xs">
                  <h3 className="font-extrabold text-sm text-dark-coffee">
                    Catat Kas Masuk / Pengeluaran Tunai
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setMvType("EXPENSE")}
                      className={`rounded-xl border py-2 font-bold inline-flex items-center justify-center gap-1.5 ${
                        mvType === "EXPENSE"
                          ? "bg-error-tint border-error-red text-error-red"
                          : "bg-white border-soft-border text-muted-gray"
                      }`}
                    >
                      <ArrowUpCircle className="h-4 w-4" />
                      Pengeluaran Tunai
                    </button>
                    <button
                      type="button"
                      onClick={() => setMvType("CASH_IN")}
                      className={`rounded-xl border py-2 font-bold inline-flex items-center justify-center gap-1.5 ${
                        mvType === "CASH_IN"
                          ? "bg-success-tint border-success-green text-success-green"
                          : "bg-white border-soft-border text-muted-gray"
                      }`}
                    >
                      <ArrowDownCircle className="h-4 w-4" />
                      Kas Masuk
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="number"
                      required
                      min={1}
                      value={mvAmount}
                      onChange={(e) => setMvAmount(e.target.value)}
                      placeholder="Nominal (Rp)"
                      className="rustic-input text-xs"
                    />
                    <input
                      required
                      value={mvNote}
                      onChange={(e) => setMvNote(e.target.value)}
                      placeholder="Keterangan (mis. Beli es batu)"
                      className="rustic-input text-xs sm:col-span-2"
                    />
                  </div>
                  <button type="submit" disabled={busy} className="rustic-btn-outline text-xs">
                    Simpan Mutasi Kas
                  </button>

                  {(openShift.movements ?? []).length > 0 && (
                    <div className="pt-2 border-t border-soft-border space-y-1.5">
                      {(openShift.movements ?? []).map((m) => (
                        <div key={m.id} className="flex items-center justify-between py-1">
                          <div>
                            <span className="font-bold text-dark-coffee">{m.note}</span>
                            <span className="text-muted-gray"> · {m.user_name}</span>
                          </div>
                          <span
                            className={`font-extrabold ${
                              m.type === "CASH_IN" ? "text-success-green" : "text-error-red"
                            }`}
                          >
                            {m.type === "CASH_IN" ? "+" : "-"}
                            {formatRupiah(m.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </form>
              </div>

              {/* Close Shift Form */}
              <form
                onSubmit={handleCloseShift}
                className="lg:col-span-5 rustic-card p-5 space-y-4 h-fit text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <DoorClosed className="h-5 w-5 text-coffee-brown" />
                  <h3 className="font-extrabold text-base text-dark-coffee">Tutup Shift &amp; Hitung Fisik</h3>
                </div>
                <div>
                  <label className="font-bold text-dark-coffee">Jumlah Uang Fisik di Laci (Rp) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={countedText}
                    onChange={(e) => setCountedText(e.target.value)}
                    placeholder={String(liveMetrics.expectedCash)}
                    className="rustic-input mt-1 text-base font-extrabold"
                  />
                </div>
                {previewDiff !== null && (
                  <div
                    className={`rounded-xl p-3 border font-bold flex items-center justify-between ${
                      previewDiff === 0
                        ? "bg-success-tint border-success-green/30 text-success-green"
                        : previewDiff > 0
                          ? "bg-info-tint border-info-blue/30 text-info-blue"
                          : "bg-error-tint border-error-red/30 text-error-red"
                    }`}
                  >
                    <span>
                      {previewDiff === 0
                        ? "Kas Pas (Sesuai)"
                        : previewDiff > 0
                          ? "Selisih Lebih"
                          : "Selisih Kurang"}
                    </span>
                    <span className="text-sm font-extrabold">{formatRupiah(previewDiff)}</span>
                  </div>
                )}
                <div>
                  <label className="font-bold text-dark-coffee">Catatan Penutupan</label>
                  <textarea
                    rows={3}
                    value={closeNote}
                    onChange={(e) => setCloseNote(e.target.value)}
                    placeholder="Opsional..."
                    className="rustic-input mt-1 text-xs"
                  />
                </div>
                <button type="submit" disabled={busy} className="rustic-btn-primary w-full">
                  Tutup Shift &amp; Simpan Rekonsiliasi
                </button>
              </form>
            </div>
          )
        )}

        {/* Shift History */}
        <div className="rustic-card p-5 space-y-3">
          <h2 className="font-extrabold text-base text-dark-coffee">Riwayat Shift Ditutup</h2>
          {closedShifts.length === 0 ? (
            <p className="text-xs text-muted-gray">Belum ada riwayat shift yang ditutup.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-soft-border text-muted-gray">
                    <th className="py-2 pr-3">Shift</th>
                    <th className="py-2 pr-3">Dibuka / Ditutup</th>
                    <th className="py-2 pr-3 text-right">Tunai</th>
                    <th className="py-2 pr-3 text-right">Seharusnya</th>
                    <th className="py-2 pr-3 text-right">Fisik</th>
                    <th className="py-2 text-right">Selisih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-soft-border">
                  {closedShifts.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-3 font-bold">
                        #{s.id} ({s.opened_by_name})
                      </td>
                      <td className="py-2.5 pr-3 text-muted-gray">
                        {formatDateTimeID(s.opened_at)} →{" "}
                        {s.closed_at ? formatDateTimeID(s.closed_at) : "-"}
                      </td>
                      <td className="py-2.5 pr-3 text-right">{formatRupiah(s.cash_sales ?? 0)}</td>
                      <td className="py-2.5 pr-3 text-right">{formatRupiah(s.expected_cash ?? 0)}</td>
                      <td className="py-2.5 pr-3 text-right font-bold">
                        {formatRupiah(s.counted_cash ?? 0)}
                      </td>
                      <td
                        className={`py-2.5 text-right font-extrabold ${
                          (s.difference ?? 0) === 0
                            ? "text-success-green"
                            : (s.difference ?? 0) < 0
                              ? "text-error-red"
                              : "text-info-blue"
                        }`}
                      >
                        {formatRupiah(s.difference ?? 0)}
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
