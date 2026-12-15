import {
  CartLine,
  CartTotals,
  Discount,
  ICE_LABELS,
  OrderDiscount,
  SUGAR_LABELS,
} from "./types";
import { percentOf } from "./money";

export function getCartLineUnitPrice(line: Pick<CartLine, "basePrice" | "sizeExtra" | "toppings">): number {
  const toppingTotal = line.toppings.reduce((sum, t) => sum + Math.max(0, t.price), 0);
  return Math.max(0, line.basePrice) + Math.max(0, line.sizeExtra) + toppingTotal;
}

export function getCartLineSubtotal(line: CartLine): number {
  return getCartLineUnitPrice(line) * Math.max(1, line.quantity);
}

export function getCartLineOptionSummary(line: CartLine): string {
  const parts: string[] = [];
  if (line.sizeName) parts.push(line.sizeName);
  if (line.sugar) parts.push(SUGAR_LABELS[line.sugar]);
  if (line.ice) parts.push(ICE_LABELS[line.ice]);
  if (line.toppings.length > 0) {
    parts.push("+ " + line.toppings.map((t) => t.name).join(", "));
  }
  return parts.join(" · ");
}

export function isSameCartConfig(a: CartLine, b: CartLine): boolean {
  const aTops = a.toppings.map((t) => t.toppingId).sort((x, y) => x - y);
  const bTops = b.toppings.map((t) => t.toppingId).sort((x, y) => x - y);
  return (
    a.productId === b.productId &&
    a.sizeId === b.sizeId &&
    a.sugar === b.sugar &&
    a.ice === b.ice &&
    a.note.trim() === b.note.trim() &&
    aTops.length === bTops.length &&
    aTops.every((v, idx) => v === bTops[idx])
  );
}

function ruleAppliesTo(line: CartLine, rule: Discount): boolean {
  if (!rule.is_active) return false;
  if (rule.scope === "PRODUCT") return rule.product_id === line.productId;
  if (rule.scope === "BUNDLE") return line.productType === "PAKET";
  return false;
}

export function calculateLineDiscount(line: CartLine, rule: Discount): number {
  const sub = getCartLineSubtotal(line);
  const amount =
    rule.type === "NOMINAL" ? rule.value * line.quantity : percentOf(sub, rule.value);
  return Math.max(0, Math.min(sub, amount));
}

export function calculateOrderDiscountAmount(base: number, discount: OrderDiscount | null): number {
  if (!discount || base <= 0) return 0;
  if (base < discount.minPurchase) return 0;
  const amount =
    discount.type === "NOMINAL" ? discount.value : percentOf(base, discount.value);
  return Math.max(0, Math.min(base, amount));
}

/**
 * Mesin kalkulasi harga murni (porting identik dari PricingEngine.kt):
 * - Harga Satuan = Harga Dasar + Tambahan Ukuran + Total Harga Topping
 * - Subtotal Item = Harga Satuan × Jumlah
 * - Total Pembayaran = max(0, Subtotal - Diskon Item - Diskon Order + Biaya Tambahan)
 */
export function calculateCartTotals(
  lines: CartLine[],
  activePromos: Discount[],
  orderDiscount: OrderDiscount | null,
  extraFee: number
): CartTotals {
  const subtotal = lines.reduce((sum, l) => sum + getCartLineSubtotal(l), 0);
  const lineDiscounts: Record<string, number> = {};
  const linePromoNames: Record<string, string> = {};

  for (const line of lines) {
    let bestAmount = 0;
    let bestName = "";
    for (const rule of activePromos) {
      if (!ruleAppliesTo(line, rule)) continue;
      const amt = calculateLineDiscount(line, rule);
      if (amt > bestAmount) {
        bestAmount = amt;
        bestName = rule.name;
      }
    }
    if (bestAmount > 0) {
      lineDiscounts[line.key] = bestAmount;
      linePromoNames[line.key] = bestName;
    }
  }

  const itemDiscount = Math.min(
    subtotal,
    Object.values(lineDiscounts).reduce((a, b) => a + b, 0)
  );
  const afterItem = subtotal - itemDiscount;
  const orderDisc = calculateOrderDiscountAmount(afterItem, orderDiscount);
  const orderDiscountNotMet =
    orderDiscount !== null && afterItem < orderDiscount.minPurchase;
  const safeExtraFee = Math.max(0, Math.round(extraFee));
  const total = Math.max(0, afterItem - orderDisc + safeExtraFee);

  return {
    itemCount: lines.reduce((sum, l) => sum + l.quantity, 0),
    subtotal,
    lineDiscounts,
    linePromoNames,
    itemDiscount,
    orderDiscount: orderDisc,
    orderDiscountLabel: orderDiscount?.label ?? null,
    orderDiscountNotMet,
    extraFee: safeExtraFee,
    total,
    discountTotal: itemDiscount + orderDisc,
  };
}

/**
 * Ekspansi kebutuhan stok seluruh keranjang (termasuk komponen paket bundling).
 */
export function calculateStockRequirements(
  lines: Array<{ productId: number; quantity: number }>,
  bundleComponents: Record<number, Array<{ componentProductId: number; quantity: number }>>
): Record<number, number> {
  const result: Record<number, number> = {};
  for (const { productId, quantity } of lines) {
    result[productId] = (result[productId] ?? 0) + quantity;
    const comps = bundleComponents[productId];
    if (comps) {
      for (const comp of comps) {
        result[comp.componentProductId] =
          (result[comp.componentProductId] ?? 0) + comp.quantity * quantity;
      }
    }
  }
  return result;
}

/**
 * Rumus rekonsiliasi kas shift:
 * Kas Seharusnya = Saldo Awal + Penerimaan Tunai + Kas Masuk - Pengeluaran Tunai
 */
export function calculateExpectedCash(
  openingCash: number,
  cashSales: number,
  cashIn: number,
  cashExpenses: number
): number {
  return openingCash + cashSales + cashIn - cashExpenses;
}

export function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
