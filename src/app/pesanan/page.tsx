"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Ban,
  CheckCircle2,
  Clock,
  Printer,
  Radio,
  Search,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ReceiptModal } from "@/components/ReceiptModal";
import { usePos } from "@/context/PosContext";
import {
  ICE_LABELS,
  Order,
  ORDER_NEXT_STATUS,
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  OrderStatus,
  PAYMENT_METHOD_LABELS,
  SUGAR_LABELS,
} from "@/lib/types";
import { formatDateTimeID, formatRupiah } from "@/lib/money";
import { cancelOrderWithRefund, updateOrderStatus } from "@/lib/pos-service";

const STATUS_STYLE: Record<OrderStatus, string> = {
  MENUNGGU: "bg-warning-tint text-warning-amber border-warning-amber/30",
  DIPROSES: "bg-info-tint text-info-blue border-info-blue/30",
  SIAP: "bg-caramel-tint text-coffee-brown border-caramel/40",
  SELESAI: "bg-success-tint text-success-green border-success-green/30",
  DIBATALKAN: "bg-error-tint text-error-red border-error-red/30",
};

export default function PesananPage() {
  const { currentUser, orders, settings, realtimeStatus, refreshData, showToast } = usePos();
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "ALL" | "ACTIVE">("ALL");
  const [search, setSearch] = useState("");
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter === "ACTIVE") {
        if (!["MENUNGGU", "DIPROSES", "SIAP"].includes(o.status)) return false;
      } else if (statusFilter !== "ALL" && o.status !== statusFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          o.transaction_no.toLowerCase().includes(q) ||
          (o.customer_name ?? "").toLowerCase().includes(q) ||
          o.cashier_name.toLowerCase().includes(q) ||
          o.items.some((i) => i.product_name.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [orders, statusFilter, search]);

  const handleAdvanceStatus = async (order: Order) => {
    const next = ORDER_NEXT_STATUS[order.status];
    if (!next) return;
    setBusyId(order.id);
    const res = await updateOrderStatus(order.id, next);
    setBusyId(null);
    if (!res.ok) {
      showToast(res.error ?? "Gagal memperbarui status.", "error");
      return;
    }
    await refreshData();
    showToast(`Antrean #${order.queue_no} diperbarui menjadi ${ORDER_STATUS_LABELS[next]}.`);
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget || !currentUser) return;
    setBusyId(cancelTarget.id);
    const res = await cancelOrderWithRefund(
      cancelTarget.id,
      cancelReason,
      currentUser.name,
      currentUser.role
    );
    setBusyId(null);
    if (!res.ok) {
      showToast(res.error ?? "Gagal membatalkan pesanan.", "error");
      return;
    }
    setCancelTarget(null);
    setCancelReason("");
    await refreshData();
    showToast("Pesanan dibatalkan & stok otomatis dikembalikan.", "info");
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-dark-coffee">Antrean &amp; Riwayat Pesanan</h1>
            <p className="text-xs text-muted-gray mt-0.5">
              Pantau alur pesanan secara real-time, cetak ulang struk, atau batalkan pesanan dengan pengembalian stok otomatis.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white border border-soft-border px-3.5 py-2 text-xs font-bold">
            <Radio
              className={`h-4 w-4 ${
                realtimeStatus === "CONNECTED" ? "text-success-green animate-pulse" : "text-caramel"
              }`}
            />
            {realtimeStatus === "CONNECTED"
              ? "Supabase Realtime Live Stream"
              : "Auto-Sync Aktif (Sandbox)"}
          </div>
        </div>

        {/* Filters */}
        <div className="rustic-card p-4 space-y-3">
          <div className="relative">
            <Search className="h-4 w-4 text-muted-gray absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor transaksi, pelanggan, kasir, atau nama produk..."
              className="rustic-input pl-10"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ["ALL", "Semua"],
                ["ACTIVE", "Sedang Berjalan"],
                ["MENUNGGU", "Menunggu"],
                ["DIPROSES", "Diproses"],
                ["SIAP", "Siap Diambil"],
                ["SELESAI", "Selesai"],
                ["DIBATALKAN", "Dibatalkan"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setStatusFilter(key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition ${
                  statusFilter === key
                    ? "bg-dark-coffee text-warm-cream border-dark-coffee"
                    : "bg-warm-cream text-coffee-brown border-soft-border hover:bg-warm-sand"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Order Cards */}
        {filteredOrders.length === 0 ? (
          <div className="rustic-card p-10 text-center text-muted-gray">
            <Clock className="h-10 w-10 mx-auto text-soft-border mb-2" />
            <p className="font-bold text-coffee-brown">Belum ada pesanan pada filter ini.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredOrders.map((order) => {
              const nextStatus = ORDER_NEXT_STATUS[order.status];
              return (
                <div key={order.id} className="rustic-card p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="rounded-lg bg-dark-coffee text-warm-cream px-2.5 py-0.5 text-xs font-extrabold">
                            #{String(order.queue_no).padStart(3, "0")}
                          </span>
                          <span className="font-mono text-xs font-bold text-coffee-brown">
                            {order.transaction_no}
                          </span>
                        </div>
                        <div className="text-xs text-muted-gray mt-1">
                          {formatDateTimeID(order.created_at)} · Kasir:{" "}
                          <strong className="text-dark-coffee">{order.cashier_name}</strong>
                        </div>
                      </div>
                      <span
                        className={`rounded-full border px-3 py-1 text-[11px] font-extrabold ${STATUS_STYLE[order.status]}`}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-lg bg-warm-cream border border-soft-border px-2.5 py-1 font-bold">
                        {ORDER_TYPE_LABELS[order.order_type]}
                        {order.table_no ? ` · Meja ${order.table_no}` : ""}
                      </span>
                      {order.customer_name && (
                        <span className="rounded-lg bg-warm-cream border border-soft-border px-2.5 py-1 font-semibold">
                          Pelanggan: {order.customer_name}
                        </span>
                      )}
                      <span className="rounded-lg bg-caramel-tint text-coffee-brown px-2.5 py-1 font-bold">
                        {PAYMENT_METHOD_LABELS[order.payment_method]}
                      </span>
                    </div>

                    {/* Items Snapshot */}
                    <div className="rounded-2xl bg-warm-cream/60 border border-soft-border p-3 space-y-2">
                      {order.items.map((item, i) => (
                        <div key={i} className="flex items-start justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-bold text-dark-coffee">
                              {item.quantity}× {item.product_name}
                            </div>
                            <div className="text-[11px] text-muted-gray">
                              {[
                                item.size_name,
                                item.sugar_level ? SUGAR_LABELS[item.sugar_level] : null,
                                item.ice_level ? ICE_LABELS[item.ice_level] : null,
                                item.options?.length
                                  ? "+ " + item.options.map((o) => o.name).join(", ")
                                  : null,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </div>
                          </div>
                          <span className="font-bold text-dark-coffee shrink-0">
                            {formatRupiah(item.subtotal)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {order.status === "DIBATALKAN" && order.cancel_reason && (
                      <div className="rounded-xl bg-error-tint border border-error-red/25 p-2.5 text-xs text-error-red flex items-start gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                        <div>
                          <strong>Dibatalkan oleh {order.cancelled_by}:</strong> {order.cancel_reason}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-soft-border flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-muted-gray">Total Pembayaran</div>
                      <div className="text-lg font-extrabold text-dark-coffee">
                        {formatRupiah(order.total)}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => setReceiptOrder(order)}
                        className="rustic-btn-outline text-xs py-2 px-3"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Struk
                      </button>

                      {order.status !== "DIBATALKAN" && (
                        <button
                          onClick={() => {
                            setCancelTarget(order);
                            setCancelReason("");
                          }}
                          className="rounded-xl border border-error-red/30 bg-error-tint px-3 py-2 text-xs font-bold text-error-red hover:bg-error-red hover:text-white transition inline-flex items-center gap-1"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Batal
                        </button>
                      )}

                      {nextStatus && (
                        <button
                          disabled={busyId === order.id}
                          onClick={() => handleAdvanceStatus(order)}
                          className="rustic-btn-primary text-xs py-2 px-3.5"
                        >
                          {nextStatus === "SELESAI" ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowRight className="h-3.5 w-3.5" />
                          )}
                          {ORDER_STATUS_LABELS[nextStatus]}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Cancel Order Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-coffee/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handleConfirmCancel}
            className="w-full max-w-md rounded-3xl bg-white border border-soft-border p-6 space-y-4 shadow-rustic-lg"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-error-red">
                Batalkan {cancelTarget.transaction_no}?
              </h3>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="h-8 w-8 rounded-lg border border-soft-border flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-muted-gray">
              Pesanan akan dikecualikan dari laporan omzet &amp; kas shift, serta seluruh stok yang terpotong akan{" "}
              <strong>dikembalikan otomatis</strong> dengan catatan mutasi <code className="font-mono">CANCEL_RETURN</code>.
            </p>
            <div>
              <label className="text-xs font-bold text-dark-coffee">Alasan Pembatalan *</label>
              <textarea
                required
                minLength={3}
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Contoh: Pelanggan salah pesan menu..."
                className="rustic-input mt-1 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="rustic-btn-outline text-xs"
              >
                Kembali
              </button>
              <button
                type="submit"
                disabled={busyId === cancelTarget.id || cancelReason.trim().length < 3}
                className="rounded-xl bg-error-red px-4 py-2.5 text-xs font-bold text-white hover:brightness-95 disabled:opacity-50"
              >
                Konfirmasi Pembatalan
              </button>
            </div>
          </form>
        </div>
      )}

      {receiptOrder && (
        <ReceiptModal order={receiptOrder} settings={settings} onClose={() => setReceiptOrder(null)} />
      )}
    </AppShell>
  );
}
