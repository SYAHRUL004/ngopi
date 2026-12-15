import {
  BusinessSettings,
  ICE_LABELS,
  Order,
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  SUGAR_LABELS,
} from "./types";
import { formatDateTimeID, formatRupiah } from "./money";

export function formatReceiptText(
  order: Order,
  settings: BusinessSettings,
  paperWidthMm: 58 | 80 = 58
): string {
  const cols = paperWidthMm === 80 ? 48 : 32;
  const sep = "-".repeat(cols);
  const doubleSep = "=".repeat(cols);
  const payment = order.payments?.[0];

  const center = (text: string): string => {
    const clean = text.trim();
    if (clean.length >= cols) return clean.slice(0, cols);
    const pad = Math.floor((cols - clean.length) / 2);
    return " ".repeat(pad) + clean;
  };

  const lr = (left: string, right: string): string => {
    const avail = Math.max(1, cols - right.length - 1);
    const l = left.length > avail ? left.slice(0, avail) : left;
    const spaces = Math.max(1, cols - l.length - right.length);
    return l + " ".repeat(spaces) + right;
  };

  const lines: string[] = [];
  lines.push(center(settings.business_name.toUpperCase()));
  if (settings.tagline.trim()) lines.push(center(settings.tagline.toUpperCase()));
  if (settings.address.trim()) lines.push(center(settings.address));
  if (settings.phone.trim()) lines.push(center(`Telp: ${settings.phone}`));
  lines.push(doubleSep);

  lines.push(lr("No. Trx", order.transaction_no));
  lines.push(lr("Antrean", `#${String(order.queue_no).padStart(3, "0")}`));
  lines.push(lr("Tanggal", formatDateTimeID(order.created_at)));
  lines.push(lr("Kasir", order.cashier_name));
  const typeText =
    ORDER_TYPE_LABELS[order.order_type] +
    (order.table_no ? ` (Meja ${order.table_no})` : "");
  lines.push(lr("Jenis", typeText));
  if (order.customer_name) lines.push(lr("Pelanggan", order.customer_name));
  if (order.status === "DIBATALKAN") {
    lines.push(center("*** TRANSAKSI DIBATALKAN ***"));
  }
  lines.push(sep);

  for (const item of order.items) {
    lines.push(item.product_name);
    const meta: string[] = [];
    if (item.size_name) meta.push(item.size_name);
    if (item.sugar_level) meta.push(SUGAR_LABELS[item.sugar_level]);
    if (item.ice_level) meta.push(ICE_LABELS[item.ice_level]);
    if (meta.length > 0) lines.push(`  ${meta.join(", ")}`);
    if (item.options && item.options.length > 0) {
      lines.push(`  + ${item.options.map((o) => o.name).join(", ")}`);
    }
    if (item.note) lines.push(`  Catatan: ${item.note}`);
    lines.push(
      lr(`  ${item.quantity} x ${formatRupiah(item.unit_price)}`, formatRupiah(item.subtotal))
    );
    if (item.discount_amount > 0) {
      lines.push(lr("  Promo item", `-${formatRupiah(item.discount_amount)}`));
    }
  }
  lines.push(sep);

  lines.push(lr("Subtotal", formatRupiah(order.subtotal)));
  const totalDisc = order.item_discount + order.order_discount;
  if (totalDisc > 0) {
    const discLabel =
      order.discount_label && order.order_discount > 0
        ? `Diskon (${order.discount_label})`
        : "Diskon";
    lines.push(lr(discLabel, `-${formatRupiah(totalDisc)}`));
  }
  if (order.extra_fee > 0) {
    lines.push(lr(settings.extra_fee_label, formatRupiah(order.extra_fee)));
  }
  lines.push(doubleSep);
  lines.push(lr("TOTAL BAYAR", formatRupiah(order.total)));
  lines.push(sep);

  lines.push(lr("Metode", PAYMENT_METHOD_LABELS[order.payment_method]));
  if (payment) {
    lines.push(lr("Diterima", formatRupiah(payment.amount_received)));
    if (order.payment_method === "TUNAI") {
      lines.push(lr("Kembalian", formatRupiah(payment.change_amount)));
    }
    if (payment.reference) {
      lines.push(lr("Ref", payment.reference));
    }
  }
  if (order.note) {
    lines.push(sep);
    lines.push(`Catatan: ${order.note}`);
  }
  lines.push(sep);
  lines.push(
    center(
      settings.receipt_footer.trim() ||
        "Terima kasih sudah mampir di Angkringan 6 SKS!"
    )
  );
  lines.push(center("Cloud POS · Vercel + Supabase"));

  return lines.join("\n");
}

function csvCell(raw: string): string {
  const escaped = raw.replace(/"/g, '""');
  return /[",\n\r]/.test(escaped) ? `"${escaped}"` : escaped;
}

export function buildSalesReportCsv(params: {
  periodLabel: string;
  revenue: number;
  orderCount: number;
  itemsSold: number;
  averageTransaction: number;
  cashSales: number;
  qrisSales: number;
  transferSales: number;
  estimatedProfit: number | null;
  hasCompleteCostData: boolean;
  orders: Order[];
  topProducts: Array<{
    productName: string;
    categoryName: string;
    quantity: number;
    revenue: number;
  }>;
}): string {
  const rows: string[] = [];
  rows.push("LAPORAN PENJUALAN ANGKRINGAN 6 SKS (CLOUD POS)");
  rows.push(`Periode,${csvCell(params.periodLabel)}`);
  rows.push(`Total Omzet,${params.revenue}`);
  rows.push(`Jumlah Transaksi,${params.orderCount}`);
  rows.push(`Total Produk Terjual,${params.itemsSold}`);
  rows.push(`Rata-rata Transaksi,${params.averageTransaction}`);
  rows.push(`Penjualan Tunai,${params.cashSales}`);
  rows.push(`Penjualan QRIS,${params.qrisSales}`);
  rows.push(`Penjualan Transfer Bank,${params.transferSales}`);
  rows.push(
    params.hasCompleteCostData && params.estimatedProfit !== null
      ? `Estimasi Laba Kotor,${params.estimatedProfit}`
      : "Estimasi Laba Kotor,Data modal/HPP belum lengkap"
  );
  rows.push("");
  rows.push("RIWAYAT TRANSAKSI");
  rows.push(
    "No Transaksi,Antrean,Tanggal,Kasir,Pelanggan,Jenis,Meja,Metode,Status,Subtotal,Diskon,Biaya Tambahan,Total,Item"
  );

  for (const ord of params.orders) {
    const itemText = ord.items
      .map((it) => `${it.product_name} x${it.quantity}`)
      .join("; ");
    rows.push(
      [
        ord.transaction_no,
        String(ord.queue_no),
        formatDateTimeID(ord.created_at),
        ord.cashier_name,
        ord.customer_name ?? "",
        ORDER_TYPE_LABELS[ord.order_type],
        ord.table_no ?? "",
        PAYMENT_METHOD_LABELS[ord.payment_method],
        ORDER_STATUS_LABELS[ord.status],
        String(ord.subtotal),
        String(ord.item_discount + ord.order_discount),
        String(ord.extra_fee),
        String(ord.total),
        itemText,
      ]
        .map(csvCell)
        .join(",")
    );
  }

  rows.push("");
  rows.push("REKAP PRODUK TERJUAL");
  rows.push("Produk,Kategori,Jumlah Terjual,Omzet");
  for (const p of params.topProducts) {
    rows.push(
      [p.productName, p.categoryName, String(p.quantity), String(p.revenue)]
        .map(csvCell)
        .join(",")
    );
  }

  return "\uFEFF" + rows.join("\r\n");
}
