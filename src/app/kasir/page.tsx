"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  Building2,
  Check,
  Copy,
  Minus,
  Percent,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ProductArtwork } from "@/components/ProductArtwork";
import { ReceiptModal } from "@/components/ReceiptModal";
import { usePos } from "@/context/PosContext";
import {
  CartLine,
  ICE_LABELS,
  IceLevel,
  Order,
  PaymentMethod,
  Product,
  SelectedTopping,
  SUGAR_LABELS,
  SugarLevel,
} from "@/lib/types";
import {
  generateUuid,
  getCartLineOptionSummary,
  getCartLineSubtotal,
  getCartLineUnitPrice,
} from "@/lib/pricing";
import { formatRupiah, parseRupiah } from "@/lib/money";
import { submitOrder } from "@/lib/pos-service";

export default function KasirPage() {
  const {
    currentUser,
    categories,
    products,
    discounts,
    settings,
    snapshot,
    cart,
    cartTotals,
    addToCart,
    updateCartQty,
    removeFromCart,
    setOrderType,
    setCustomerName,
    setTableNo,
    setOrderNote,
    setOrderDiscount,
    clearCart,
    refreshData,
    pushStreamEvent,
    showToast,
  } = usePos();

  const [selectedCat, setSelectedCat] = useState<number | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [customizingProduct, setCustomizingProduct] = useState<Product | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  // Customization modal states
  const [selSizeId, setSelSizeId] = useState<number | null>(null);
  const [selSugar, setSelSugar] = useState<SugarLevel | null>(null);
  const [selIce, setSelIce] = useState<IceLevel | null>(null);
  const [selToppings, setSelToppings] = useState<SelectedTopping[]>([]);
  const [selQty, setSelQty] = useState(1);
  const [selNote, setSelNote] = useState("");

  // Checkout states
  const [payMethod, setPayMethod] = useState<PaymentMethod>("TUNAI");
  const [cashText, setCashText] = useState("");
  const [nonCashConfirmed, setNonCashConfirmed] = useState(false);
  const [payRef, setPayRef] = useState("");
  const [copiedBank, setCopiedBank] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const activeProducts = useMemo(() => {
    return products
      .filter((p) => p.is_active)
      .filter((p) => (selectedCat === "ALL" ? true : p.category_id === selectedCat))
      .filter((p) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          (p.category_name ?? "").toLowerCase().includes(q)
        );
      });
  }, [products, selectedCat, search]);

  const orderPromos = useMemo(
    () => discounts.filter((d) => d.is_active && d.scope === "ORDER"),
    [discounts]
  );

  const openProductSelector = (product: Product) => {
    if (!product.is_available) {
      showToast(`${product.name} sedang ditandai habis.`, "error");
      return;
    }
    if (settings.stock_enabled && product.track_stock && (product.inventory?.quantity ?? 0) <= 0) {
      showToast(`Stok ${product.name} sudah habis (0 pcs).`, "error");
      return;
    }

    const needsModal =
      product.sizes.length > 0 ||
      product.has_sugar_option ||
      product.has_ice_option ||
      product.toppings.length > 0 ||
      product.product_type === "PAKET";

    if (!needsModal) {
      addToCart({
        key: generateUuid(),
        productId: product.id,
        productName: product.name,
        categoryName: product.category_name ?? "",
        productType: product.product_type,
        imageUrl: product.image_url,
        basePrice: product.base_price,
        sizeId: null,
        sizeName: null,
        sizeExtra: 0,
        sugar: null,
        ice: null,
        toppings: [],
        note: "",
        quantity: 1,
        costPrice: product.cost_price,
        bundleSummary: null,
      });
      showToast(`${product.name} ditambahkan ke keranjang.`);
      return;
    }

    const defaultSize = product.sizes.find((s) => s.is_default) ?? product.sizes[0] ?? null;
    setSelSizeId(defaultSize?.id ?? null);
    setSelSugar(product.has_sugar_option ? "NORMAL" : null);
    setSelIce(product.has_ice_option ? "NORMAL" : null);
    setSelToppings([]);
    setSelQty(1);
    setSelNote("");
    setCustomizingProduct(product);
  };

  const confirmCustomization = () => {
    if (!customizingProduct) return;
    const size = customizingProduct.sizes.find((s) => s.id === selSizeId) ?? null;
    const bundleSummary =
      customizingProduct.bundle_items.length > 0
        ? customizingProduct.bundle_items
            .map((b) => `${b.component_name ?? "Item"} x${b.quantity}`)
            .join(", ")
        : null;

    const line: CartLine = {
      key: generateUuid(),
      productId: customizingProduct.id,
      productName: customizingProduct.name,
      categoryName: customizingProduct.category_name ?? "",
      productType: customizingProduct.product_type,
      imageUrl: customizingProduct.image_url,
      basePrice: customizingProduct.base_price,
      sizeId: size?.id ?? null,
      sizeName: size?.name ?? null,
      sizeExtra: size?.extra_price ?? 0,
      sugar: customizingProduct.has_sugar_option ? selSugar : null,
      ice: customizingProduct.has_ice_option ? selIce : null,
      toppings: selToppings,
      note: selNote.trim(),
      quantity: selQty,
      costPrice: customizingProduct.cost_price,
      bundleSummary,
    };

    addToCart(line);
    showToast(`${customizingProduct.name} (${selQty}x) masuk keranjang.`);
    setCustomizingProduct(null);
  };

  const openCheckout = () => {
    if (cart.lines.length === 0) return;
    if (cart.orderType === "DINE_IN" && !cart.tableNo.trim()) {
      showToast("Isi nomor meja terlebih dahulu untuk Dine In.", "error");
      return;
    }
    setPayMethod("TUNAI");
    setCashText(String(cartTotals.total));
    setNonCashConfirmed(false);
    setPayRef("");
    setCheckoutError(null);
    setCheckoutOpen(true);
  };

  const receivedAmount = parseRupiah(cashText);
  const changeAmount = receivedAmount - cartTotals.total;
  const isCashEnough = receivedAmount >= cartTotals.total;

  const handleConfirmPayment = async () => {
    if (!currentUser || submittingOrder) return;
    setSubmittingOrder(true);
    setCheckoutError(null);
    const res = await submitOrder(
      {
        cart,
        paymentMethod: payMethod,
        amountReceived: payMethod === "TUNAI" ? receivedAmount : cartTotals.total,
        paymentReference: payRef.trim() || null,
        cashier: currentUser,
      },
      snapshot
    );
    setSubmittingOrder(false);
    if (!res.ok) {
      setCheckoutError(res.error);
      return;
    }

    clearCart();
    setCheckoutOpen(false);
    setMobileCartOpen(false);
    setReceiptOrder(res.order);
    pushStreamEvent({
      channel: "angkringan6sks-realtime-stream",
      table: "orders",
      eventType: "INSERT",
      summary: `Transaksi baru ${res.order.transaction_no} (${formatRupiah(res.order.total)} · ${res.order.payment_method})`,
      payload: {
        transaction_no: res.order.transaction_no,
        total: res.order.total,
        method: res.order.payment_method,
      },
      source: snapshot.mode === "SUPABASE_CLOUD" ? "SUPABASE_REALTIME" : "LOCAL_SIMULATION",
    });
    await refreshData();
    showToast(`Transaksi ${res.order.transaction_no} berhasil disimpan!`);
  };

  const cartPanelContent = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-soft-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-caramel" />
          <h2 className="font-extrabold text-dark-coffee">Keranjang</h2>
          {cartTotals.itemCount > 0 && (
            <span className="rounded-full bg-dark-coffee text-warm-cream px-2 py-0.5 text-xs font-bold">
              {cartTotals.itemCount}
            </span>
          )}
        </div>
        {cart.lines.length > 0 && (
          <button
            onClick={clearCart}
            className="text-xs font-bold text-error-red hover:underline"
          >
            Kosongkan
          </button>
        )}
      </div>

      {/* Order Type & Customer */}
      <div className="p-4 border-b border-soft-border space-y-2.5 bg-warm-cream/50">
        <div className="grid grid-cols-2 gap-1.5 bg-white p-1 rounded-xl border border-soft-border">
          {(["TAKE_AWAY", "DINE_IN"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setOrderType(t)}
              className={`py-1.5 rounded-lg text-xs font-bold transition ${
                cart.orderType === t
                  ? "bg-dark-coffee text-warm-cream"
                  : "text-muted-gray hover:text-dark-coffee"
              }`}
            >
              {t === "TAKE_AWAY" ? "Take Away" : "Dine In"}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={cart.customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Nama pelanggan..."
            className="rustic-input py-2 text-xs"
          />
          {cart.orderType === "DINE_IN" ? (
            <input
              type="text"
              value={cart.tableNo}
              onChange={(e) => setTableNo(e.target.value)}
              placeholder="No. Meja *"
              className="rustic-input py-2 text-xs border-caramel"
            />
          ) : (
            <input
              type="text"
              value={cart.note}
              onChange={(e) => setOrderNote(e.target.value)}
              placeholder="Catatan order..."
              className="rustic-input py-2 text-xs"
            />
          )}
        </div>
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5 min-h-[180px]">
        {cart.lines.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-10 text-muted-gray">
            <UtensilsCrossed className="h-10 w-10 text-soft-border mb-2" />
            <p className="text-sm font-bold text-coffee-brown">Keranjang masih kosong</p>
            <p className="text-xs mt-1">Ketuk menu di sebelah kiri untuk menambahkan pesanan.</p>
          </div>
        ) : (
          cart.lines.map((line) => {
            const unitPrice = getCartLineUnitPrice(line);
            const sub = getCartLineSubtotal(line);
            const lineDisc = cartTotals.lineDiscounts[line.key] ?? 0;
            const summary = getCartLineOptionSummary(line);

            return (
              <div
                key={line.key}
                className="rounded-2xl border border-soft-border bg-warm-cream/40 p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-dark-coffee leading-snug">
                      {line.productName}
                    </div>
                    {summary && (
                      <div className="text-[11px] text-muted-gray leading-tight mt-0.5">
                        {summary}
                      </div>
                    )}
                    {line.note && (
                      <div className="text-[11px] italic text-coffee-brown mt-0.5">
                        “{line.note}”
                      </div>
                    )}
                    {lineDisc > 0 && (
                      <div className="inline-flex items-center gap-1 mt-1 rounded-full bg-success-tint text-success-green px-2 py-0.5 text-[10px] font-bold">
                        <Percent className="h-2.5 w-2.5" />
                        {cartTotals.linePromoNames[line.key]} (-{formatRupiah(lineDisc)})
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => removeFromCart(line.key)}
                    className="text-muted-gray hover:text-error-red p-1"
                    title="Hapus item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="text-xs font-extrabold text-coffee-brown">
                    {formatRupiah(unitPrice)} × {line.quantity} ={" "}
                    <span className="text-dark-coffee">{formatRupiah(sub)}</span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 bg-white border border-soft-border rounded-xl p-0.5">
                    <button
                      onClick={() => updateCartQty(line.key, line.quantity - 1)}
                      className="h-7 w-7 rounded-lg hover:bg-warm-sand flex items-center justify-center"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center text-xs font-extrabold">{line.quantity}</span>
                    <button
                      onClick={() => updateCartQty(line.key, line.quantity + 1)}
                      className="h-7 w-7 rounded-lg hover:bg-warm-sand flex items-center justify-center"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Promo Selector & Totals */}
      <div className="p-4 border-t border-soft-border bg-white space-y-3">
        {orderPromos.length > 0 && (
          <div>
            <select
              value={cart.orderDiscount?.promoId ?? ""}
              onChange={(e) => {
                const id = Number(e.target.value);
                if (!id) {
                  setOrderDiscount(null);
                  return;
                }
                const p = orderPromos.find((x) => x.id === id);
                if (p) {
                  setOrderDiscount({
                    label: p.name,
                    type: p.type,
                    value: p.value,
                    minPurchase: p.min_purchase,
                    promoId: p.id,
                  });
                }
              }}
              className="rustic-input py-2 text-xs"
            >
              <option value="">-- Tanpa Promo Transaksi --</option>
              {orderPromos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            {cartTotals.orderDiscountNotMet && cart.orderDiscount && (
              <p className="text-[11px] text-warning-amber mt-1 font-semibold">
                Minimal belanja {formatRupiah(cart.orderDiscount.minPurchase)} agar diskon aktif.
              </p>
            )}
          </div>
        )}

        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-muted-gray">
            <span>Subtotal</span>
            <span className="font-semibold text-dark-coffee">{formatRupiah(cartTotals.subtotal)}</span>
          </div>
          {cartTotals.discountTotal > 0 && (
            <div className="flex justify-between text-success-green font-semibold">
              <span>Total Diskon</span>
              <span>-{formatRupiah(cartTotals.discountTotal)}</span>
            </div>
          )}
          {cartTotals.extraFee > 0 && (
            <div className="flex justify-between text-muted-gray">
              <span>{settings.extra_fee_label}</span>
              <span>{formatRupiah(cartTotals.extraFee)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-extrabold text-dark-coffee pt-2 border-t border-soft-border">
            <span>Total Bayar</span>
            <span>{formatRupiah(cartTotals.total)}</span>
          </div>
        </div>

        <button
          disabled={cart.lines.length === 0}
          onClick={openCheckout}
          className="rustic-btn-primary w-full py-3.5 text-sm"
        >
          Bayar Sekarang · {formatRupiah(cartTotals.total)}
        </button>
      </div>
    </div>
  );

  return (
    <AppShell>
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Catalog Section */}
        <div className="xl:col-span-8 space-y-4">
          {/* Search & Category Filter */}
          <div className="rustic-card p-4 space-y-3">
            <div className="relative">
              <Search className="h-4 w-4 text-muted-gray absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kopi, es teh, gorengan, atau paket hemat..."
                className="rustic-input pl-10"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                onClick={() => setSelectedCat("ALL")}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold border transition ${
                  selectedCat === "ALL"
                    ? "bg-dark-coffee text-warm-cream border-dark-coffee"
                    : "bg-warm-cream text-coffee-brown border-soft-border hover:bg-warm-sand"
                }`}
              >
                Semua ({products.filter((p) => p.is_active).length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCat(cat.id)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold border transition ${
                    selectedCat === cat.id
                      ? "bg-dark-coffee text-warm-cream border-dark-coffee"
                      : "bg-warm-cream text-coffee-brown border-soft-border hover:bg-warm-sand"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Product Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {activeProducts.map((product) => {
              const stockQty = product.inventory?.quantity ?? null;
              const isLowStock =
                settings.stock_enabled &&
                product.track_stock &&
                stockQty !== null &&
                stockQty <= (product.inventory?.min_stock ?? 5);
              const isOut =
                !product.is_available ||
                (settings.stock_enabled && product.track_stock && stockQty !== null && stockQty <= 0);

              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => openProductSelector(product)}
                  disabled={isOut}
                  className={`group text-left rounded-2xl border overflow-hidden bg-white shadow-rustic transition flex flex-col ${
                    isOut
                      ? "opacity-55 grayscale border-soft-border cursor-not-allowed"
                      : "border-soft-border hover:border-caramel hover:shadow-rustic-lg active:scale-[0.99]"
                  }`}
                >
                  <div className="relative">
                    <ProductArtwork
                      imageUrl={product.image_url}
                      productType={product.product_type}
                      alt={product.name}
                      className="w-full h-28 sm:h-32"
                    />
                    <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                      {product.product_type === "PAKET" && (
                        <span className="rounded-full bg-dark-coffee/90 text-caramel px-2 py-0.5 text-[10px] font-extrabold">
                          PAKET
                        </span>
                      )}
                      {isOut && (
                        <span className="rounded-full bg-error-red text-white px-2 py-0.5 text-[10px] font-bold">
                          Habis
                        </span>
                      )}
                      {!isOut && isLowStock && (
                        <span className="rounded-full bg-warning-amber text-white px-2 py-0.5 text-[10px] font-bold">
                          Sisa {stockQty}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-sm text-dark-coffee group-hover:text-coffee-brown line-clamp-1">
                        {product.name}
                      </div>
                      <p className="text-[11px] text-muted-gray line-clamp-2 mt-0.5">
                        {product.description || product.category_name}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="font-extrabold text-sm text-coffee-brown">
                        {formatRupiah(product.base_price)}
                      </span>
                      {settings.stock_enabled && product.track_stock && stockQty !== null && !isOut && (
                        <span className="text-[10px] font-semibold text-muted-gray">
                          Stok {stockQty}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Sticky Cart Panel */}
        <div className="hidden xl:block xl:col-span-4 sticky top-20">
          <div className="rustic-card overflow-hidden max-h-[calc(100vh-6.5rem)] flex flex-col">
            {cartPanelContent}
          </div>
        </div>
      </div>

      {/* Mobile Floating Cart Bar */}
      {cart.lines.length > 0 && (
        <div className="xl:hidden fixed bottom-16 inset-x-4 z-20">
          <button
            onClick={() => setMobileCartOpen(true)}
            className="w-full rounded-2xl bg-dark-coffee text-warm-cream px-4 py-3.5 shadow-rustic-lg flex items-center justify-between"
          >
            <span className="flex items-center gap-2 font-bold text-sm">
              <ShoppingBag className="h-4 w-4 text-caramel" />
              {cartTotals.itemCount} item di keranjang
            </span>
            <span className="font-extrabold text-sm text-caramel">
              {formatRupiah(cartTotals.total)} →
            </span>
          </button>
        </div>
      )}

      {/* Mobile Cart Drawer */}
      {mobileCartOpen && (
        <div className="xl:hidden fixed inset-0 z-40 bg-dark-coffee/60 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-md bg-white h-full flex flex-col relative">
            <button
              onClick={() => setMobileCartOpen(false)}
              className="absolute top-3.5 right-3.5 h-8 w-8 rounded-lg border border-soft-border flex items-center justify-center z-10"
            >
              <X className="h-4 w-4" />
            </button>
            {cartPanelContent}
          </div>
        </div>
      )}

      {/* Customization Modal */}
      {customizingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-coffee/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-3xl bg-white border border-soft-border shadow-rustic-lg overflow-hidden my-auto">
            <div className="relative">
              <ProductArtwork
                imageUrl={customizingProduct.image_url}
                productType={customizingProduct.product_type}
                alt={customizingProduct.name}
                className="w-full h-36"
              />
              <button
                onClick={() => setCustomizingProduct(null)}
                className="absolute top-3 right-3 h-9 w-9 rounded-full bg-white/90 flex items-center justify-center shadow"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
              <div>
                <h3 className="text-lg font-extrabold text-dark-coffee">{customizingProduct.name}</h3>
                <p className="text-xs text-muted-gray mt-0.5">{customizingProduct.description}</p>
                {customizingProduct.bundle_items.length > 0 && (
                  <div className="mt-2 rounded-xl bg-caramel-tint/60 p-2.5 text-xs text-coffee-brown">
                    <strong>Isi Paket:</strong>{" "}
                    {customizingProduct.bundle_items
                      .map((b) => `${b.component_name} (${b.quantity}x)`)
                      .join(" · ")}
                  </div>
                )}
              </div>

              {customizingProduct.sizes.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase text-muted-gray">Pilih Ukuran</label>
                  <div className="grid grid-cols-2 gap-2">
                    {customizingProduct.sizes.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelSizeId(s.id)}
                        className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                          selSizeId === s.id
                            ? "border-dark-coffee bg-dark-coffee text-warm-cream"
                            : "border-soft-border bg-warm-cream/40 text-dark-coffee"
                        }`}
                      >
                        <div>{s.name}</div>
                        <div className="text-[11px] opacity-80">
                          {s.extra_price > 0 ? `+${formatRupiah(s.extra_price)}` : "Harga dasar"}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {customizingProduct.has_sugar_option && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase text-muted-gray">Tingkat Gula</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(SUGAR_LABELS) as SugarLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSelSugar(lvl)}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          selSugar === lvl
                            ? "border-coffee-brown bg-caramel-tint text-dark-coffee"
                            : "border-soft-border bg-white text-muted-gray"
                        }`}
                      >
                        {SUGAR_LABELS[lvl]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {customizingProduct.has_ice_option && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase text-muted-gray">Tingkat Es</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(ICE_LABELS) as IceLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSelIce(lvl)}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                          selIce === lvl
                            ? "border-coffee-brown bg-caramel-tint text-dark-coffee"
                            : "border-soft-border bg-white text-muted-gray"
                        }`}
                      >
                        {ICE_LABELS[lvl]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {customizingProduct.toppings.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase text-muted-gray">
                    Topping Tambahan (Multi-pilih)
                  </label>
                  <div className="space-y-1.5">
                    {customizingProduct.toppings.map((t) => {
                      const checked = selToppings.some((x) => x.toppingId === t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSelToppings((prev) =>
                              checked
                                ? prev.filter((x) => x.toppingId !== t.id)
                                : [...prev, { toppingId: t.id, name: t.name, price: t.price }]
                            );
                          }}
                          className={`w-full rounded-xl border px-3 py-2 flex items-center justify-between text-xs font-bold transition ${
                            checked
                              ? "border-coffee-brown bg-caramel-tint text-dark-coffee"
                              : "border-soft-border bg-white text-dark-coffee"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className={`h-4 w-4 rounded flex items-center justify-center border ${
                                checked ? "bg-dark-coffee border-dark-coffee text-white" : "border-soft-border"
                              }`}
                            >
                              {checked && <Check className="h-3 w-3" />}
                            </span>
                            {t.name}
                          </span>
                          <span className="text-coffee-brown">+{formatRupiah(t.price)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase text-muted-gray">Catatan Item</label>
                <input
                  type="text"
                  value={selNote}
                  onChange={(e) => setSelNote(e.target.value)}
                  placeholder="Contoh: pisah es, jangan terlalu kental..."
                  className="rustic-input text-xs"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-soft-border">
                <div className="inline-flex items-center gap-2 border border-soft-border rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setSelQty((q) => Math.max(1, q - 1))}
                    className="h-8 w-8 rounded-lg hover:bg-warm-sand flex items-center justify-center"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center font-extrabold">{selQty}</span>
                  <button
                    type="button"
                    onClick={() => setSelQty((q) => Math.min(99, q + 1))}
                    className="h-8 w-8 rounded-lg hover:bg-warm-sand flex items-center justify-center"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={confirmCustomization}
                  className="rustic-btn-primary text-xs px-5 py-3"
                >
                  Tambah ·{" "}
                  {formatRupiah(
                    getCartLineUnitPrice({
                      basePrice: customizingProduct.base_price,
                      sizeExtra:
                        customizingProduct.sizes.find((s) => s.id === selSizeId)?.extra_price ?? 0,
                      toppings: selToppings,
                    }) * selQty
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-coffee/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-3xl bg-white border border-soft-border shadow-rustic-lg overflow-hidden my-auto">
            <div className="px-6 py-4 bg-dark-coffee text-warm-cream flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base">Pembayaran &amp; Checkout</h3>
                <p className="text-xs text-caramel font-semibold">
                  {cartTotals.itemCount} item · Total {formatRupiah(cartTotals.total)}
                </p>
              </div>
              <button
                onClick={() => setCheckoutOpen(false)}
                className="h-8 w-8 rounded-lg bg-white/10 flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {checkoutError && (
                <div className="rounded-xl bg-error-tint border border-error-red/30 p-3 text-xs font-bold text-error-red flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {checkoutError}
                </div>
              )}

              {/* Payment Method Selector */}
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "TUNAI", label: "Tunai", icon: Banknote },
                    { id: "QRIS", label: "QRIS", icon: QrCode },
                    { id: "TRANSFER", label: "Transfer", icon: Building2 },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setPayMethod(m.id);
                        setCheckoutError(null);
                      }}
                      className={`rounded-2xl border p-3 flex flex-col items-center gap-1.5 text-xs font-bold transition ${
                        payMethod === m.id
                          ? "border-dark-coffee bg-caramel-tint text-dark-coffee ring-2 ring-caramel/30"
                          : "border-soft-border bg-white text-muted-gray hover:bg-warm-cream"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {payMethod === "TUNAI" && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-dark-coffee">Uang Diterima (Rp)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={cashText}
                      onChange={(e) => setCashText(e.target.value.replace(/[^\d]/g, ""))}
                      className="rustic-input text-lg font-extrabold mt-1"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCashText(String(cartTotals.total))}
                      className="rounded-xl bg-dark-coffee text-warm-cream px-3 py-1.5 text-xs font-bold"
                    >
                      Uang Pas
                    </button>
                    {[10000, 20000, 50000, 100000].map((nom) => (
                      <button
                        key={nom}
                        type="button"
                        onClick={() => setCashText(String(nom))}
                        className="rounded-xl border border-soft-border bg-warm-cream px-3 py-1.5 text-xs font-bold text-dark-coffee hover:bg-warm-sand"
                      >
                        {formatRupiah(nom)}
                      </button>
                    ))}
                  </div>
                  <div
                    className={`rounded-2xl p-4 flex items-center justify-between border ${
                      isCashEnough
                        ? "bg-success-tint border-success-green/30"
                        : "bg-error-tint border-error-red/30"
                    }`}
                  >
                    <span className="text-xs font-bold">
                      {isCashEnough ? "Uang Kembalian" : "Uang Pembayaran Kurang"}
                    </span>
                    <span
                      className={`text-xl font-extrabold ${
                        isCashEnough ? "text-success-green" : "text-error-red"
                      }`}
                    >
                      {formatRupiah(Math.abs(changeAmount))}
                    </span>
                  </div>
                </div>
              )}

              {payMethod === "QRIS" && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-soft-border bg-warm-cream/60 p-4 flex flex-col items-center text-center space-y-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={settings.qris_image_url || "/images/qris-default.jpg"}
                      alt="QRIS Angkringan 6 SKS"
                      className="w-52 h-52 object-contain rounded-xl bg-white p-2 border border-soft-border"
                    />
                    <div className="text-xs font-extrabold text-dark-coffee">
                      {settings.business_name}
                    </div>
                    <div className="text-[11px] font-mono text-muted-gray">
                      NMID: {settings.qris_nmid}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="No. Referensi QRIS (opsional)"
                    className="rustic-input text-xs"
                  />
                  <label className="flex items-center gap-2.5 text-xs font-bold text-dark-coffee cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={nonCashConfirmed}
                      onChange={(e) => setNonCashConfirmed(e.target.checked)}
                      className="h-4 w-4 rounded accent-dark-coffee"
                    />
                    Saya pastikan pembayaran QRIS {formatRupiah(cartTotals.total)} sudah masuk.
                  </label>
                </div>
              )}

              {payMethod === "TRANSFER" && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-soft-border bg-warm-cream/60 p-4 space-y-2">
                    <div className="text-xs font-bold text-muted-gray uppercase">
                      Rekening Transfer Resmi
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold text-dark-coffee">
                          {settings.bank_name}
                        </div>
                        <div className="font-mono text-lg font-extrabold text-coffee-brown">
                          {settings.bank_account_number}
                        </div>
                        <div className="text-xs text-muted-gray">a.n. {settings.bank_account_holder}</div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(settings.bank_account_number);
                          setCopiedBank(true);
                          setTimeout(() => setCopiedBank(false), 2000);
                        }}
                        className="rustic-btn-outline text-xs py-2 px-3"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {copiedBank ? "Tersalin" : "Salin"}
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="No. Referensi Transfer / Bukti (opsional)"
                    className="rustic-input text-xs"
                  />
                  <label className="flex items-center gap-2.5 text-xs font-bold text-dark-coffee cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={nonCashConfirmed}
                      onChange={(e) => setNonCashConfirmed(e.target.checked)}
                      className="h-4 w-4 rounded accent-dark-coffee"
                    />
                    Saya pastikan transfer {formatRupiah(cartTotals.total)} sudah diterima.
                  </label>
                </div>
              )}

              <button
                type="button"
                disabled={
                  submittingOrder ||
                  (payMethod === "TUNAI" ? !isCashEnough : !nonCashConfirmed)
                }
                onClick={handleConfirmPayment}
                className="rustic-btn-primary w-full py-3.5 text-sm"
              >
                {submittingOrder
                  ? "Menyimpan Transaksi ke Cloud..."
                  : `Konfirmasi Pembayaran · ${formatRupiah(cartTotals.total)}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {receiptOrder && (
        <ReceiptModal
          order={receiptOrder}
          settings={settings}
          isFresh
          onClose={() => setReceiptOrder(null)}
        />
      )}
    </AppShell>
  );
}
