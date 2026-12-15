"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Copy, Download, Printer, Share2, X } from "lucide-react";
import { BusinessSettings, Order } from "@/lib/types";
import { formatReceiptText } from "@/lib/receipt";
import { formatRupiah } from "@/lib/money";

interface ReceiptModalProps {
  order: Order;
  settings: BusinessSettings;
  isFresh?: boolean;
  onClose: () => void;
}

export function ReceiptModal({ order, settings, isFresh = false, onClose }: ReceiptModalProps) {
  const [paperWidth, setPaperWidth] = useState<58 | 80>(58);
  const [copied, setCopied] = useState(false);

  const receiptText = useMemo(
    () => formatReceiptText(order, settings, paperWidth),
    [order, settings, paperWidth]
  );

  const payment = order.payments?.[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(receiptText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleShareWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(receiptText)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([receiptText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `struk-${order.transaction_no}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-coffee/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-3xl border border-soft-border bg-warm-cream shadow-rustic-lg overflow-hidden my-auto">
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-soft-border">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-full bg-success-tint text-success-green flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-dark-coffee text-base">
                {isFresh ? "Transaksi Berhasil Disimpan!" : `Struk ${order.transaction_no}`}
              </h3>
              <p className="text-xs text-muted-gray">
                Antrean #{String(order.queue_no).padStart(3, "0")} · {order.transaction_no}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="h-9 w-9 rounded-xl border border-soft-border flex items-center justify-center text-muted-gray hover:bg-warm-sand"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {isFresh && order.payment_method === "TUNAI" && payment && (
            <div className="rounded-2xl bg-success-tint border border-success-green/25 p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-success-green uppercase tracking-wider">
                  Uang Kembalian
                </div>
                <div className="text-2xl font-extrabold text-dark-coffee">
                  {formatRupiah(payment.change_amount)}
                </div>
              </div>
              <div className="text-right text-xs text-muted-gray">
                <div>Total: {formatRupiah(order.total)}</div>
                <div>Diterima: {formatRupiah(payment.amount_received)}</div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-gray uppercase tracking-wider">
              Preview Struk Thermal
            </span>
            <div className="inline-flex rounded-xl border border-soft-border bg-white p-0.5 text-xs">
              <button
                onClick={() => setPaperWidth(58)}
                className={`px-3 py-1 rounded-lg font-semibold transition ${
                  paperWidth === 58 ? "bg-dark-coffee text-warm-cream" : "text-muted-gray"
                }`}
              >
                58 mm
              </button>
              <button
                onClick={() => setPaperWidth(80)}
                className={`px-3 py-1 rounded-lg font-semibold transition ${
                  paperWidth === 80 ? "bg-dark-coffee text-warm-cream" : "text-muted-gray"
                }`}
              >
                80 mm
              </button>
            </div>
          </div>

          <div
            id="thermal-receipt-print-area"
            className="rounded-2xl border border-dashed border-coffee-brown/35 bg-white p-4 overflow-x-auto"
          >
            <pre className="font-mono text-[11px] sm:text-xs leading-relaxed text-dark-coffee whitespace-pre mx-auto w-fit">
              {receiptText}
            </pre>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button onClick={() => window.print()} className="rustic-btn-primary text-xs py-2.5">
              <Printer className="h-4 w-4" />
              Cetak
            </button>
            <button onClick={handleCopy} className="rustic-btn-outline text-xs py-2.5">
              <Copy className="h-4 w-4" />
              {copied ? "Tersalin!" : "Salin"}
            </button>
            <button onClick={handleShareWhatsApp} className="rustic-btn-outline text-xs py-2.5">
              <Share2 className="h-4 w-4" />
              WhatsApp
            </button>
            <button onClick={handleDownloadTxt} className="rustic-btn-outline text-xs py-2.5">
              <Download className="h-4 w-4" />
              Unduh TXT
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
