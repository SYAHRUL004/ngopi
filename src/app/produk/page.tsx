"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  Edit3,
  Lock,
  Percent,
  Plus,
  Tag,
  Upload,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ProductArtwork } from "@/components/ProductArtwork";
import { usePos } from "@/context/PosContext";
import {
  DiscountScope,
  DiscountType,
  Product,
  ProductType,
  STOCK_MOVEMENT_LABELS,
} from "@/lib/types";
import { formatDateTimeID, formatRupiah } from "@/lib/money";
import {
  adjustInventoryStock,
  saveCategory,
  saveDiscount,
  saveProduct,
  saveTopping,
  toggleDiscountActive,
  toggleProductAvailability,
  uploadToCloudStorage,
} from "@/lib/pos-service";

export default function ProdukPage() {
  const {
    currentUser,
    categories,
    toppings,
    products,
    discounts,
    stockMovements,
    refreshData,
    showToast,
  } = usePos();
  const isAdmin = currentUser?.role === "ADMIN";

  const [tab, setTab] = useState<"MENU" | "STOK" | "MASTER" | "PROMO">("MENU");

  // Product Form Modal
  const [editingProd, setEditingProd] = useState<Product | "NEW" | null>(null);
  const [pName, setPName] = useState("");
  const [pCatId, setPCatId] = useState<number>(categories[0]?.id ?? 1);
  const [pType, setPType] = useState<ProductType>("MINUMAN");
  const [pDesc, setPDesc] = useState("");
  const [pBasePrice, setPBasePrice] = useState("10000");
  const [pCostPrice, setPCostPrice] = useState("");
  const [pImageUrl, setPImageUrl] = useState<string | null>(null);
  const [pSugar, setPSugar] = useState(true);
  const [pIce, setPIce] = useState(true);
  const [pTrackStock, setPTrackStock] = useState(false);
  const [pInitStock, setPInitStock] = useState("20");
  const [pMinStock, setPMinStock] = useState("5");
  const [pToppingIds, setPToppingIds] = useState<number[]>([]);
  const [pSizes, setPSizes] = useState<Array<{ name: string; extra_price: number; is_default: boolean }>>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);

  // Stock Modal
  const [stockTarget, setStockTarget] = useState<Product | null>(null);
  const [stockMode, setStockMode] = useState<"RESTOCK" | "ADJUSTMENT">("RESTOCK");
  const [stockAmount, setStockAmount] = useState("10");
  const [stockMin, setStockMin] = useState("5");
  const [stockNote, setStockNote] = useState("");

  // Master inputs
  const [newCatName, setNewCatName] = useState("");
  const [newTopName, setNewTopName] = useState("");
  const [newTopPrice, setNewTopPrice] = useState("3000");

  // Promo inputs
  const [promoName, setPromoName] = useState("");
  const [promoType, setPromoType] = useState<DiscountType>("PERCENT");
  const [promoVal, setPromoVal] = useState("10");
  const [promoScope, setPromoScope] = useState<DiscountScope>("ORDER");
  const [promoMin, setPromoMin] = useState("0");
  const [promoProdId, setPromoProdId] = useState<string>("");

  const trackedProducts = useMemo(() => products.filter((p) => p.track_stock), [products]);

  const openProductForm = (p: Product | "NEW") => {
    if (!isAdmin) return;
    setEditingProd(p);
    if (p === "NEW") {
      setPName("");
      setPCatId(categories[0]?.id ?? 1);
      setPType("MINUMAN");
      setPDesc("");
      setPBasePrice("10000");
      setPCostPrice("");
      setPImageUrl(null);
      setPSugar(true);
      setPIce(true);
      setPTrackStock(false);
      setPInitStock("20");
      setPMinStock("5");
      setPToppingIds([]);
      setPSizes([
        { name: "Regular", extra_price: 0, is_default: true },
        { name: "Large", extra_price: 3000, is_default: false },
      ]);
    } else {
      setPName(p.name);
      setPCatId(p.category_id);
      setPType(p.product_type);
      setPDesc(p.description);
      setPBasePrice(String(p.base_price));
      setPCostPrice(p.cost_price !== null ? String(p.cost_price) : "");
      setPImageUrl(p.image_url);
      setPSugar(p.has_sugar_option);
      setPIce(p.has_ice_option);
      setPTrackStock(p.track_stock);
      setPInitStock(String(p.inventory?.quantity ?? 20));
      setPMinStock(String(p.inventory?.min_stock ?? 5));
      setPToppingIds(p.toppings.map((t) => t.id));
      setPSizes(
        p.sizes.map((s) => ({
          name: s.name,
          extra_price: s.extra_price,
          is_default: s.is_default,
        }))
      );
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    const res = await uploadToCloudStorage(file, "products");
    setUploadingPhoto(false);
    if (!res.ok) {
      showToast(res.error, "error");
      return;
    }
    setPImageUrl(res.publicUrl);
    showToast("Foto produk berhasil diunggah ke Cloud Storage!");
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !pName.trim()) return;
    setSaving(true);
    const res = await saveProduct(
      {
        id: editingProd && editingProd !== "NEW" ? editingProd.id : undefined,
        category_id: pCatId,
        name: pName,
        description: pDesc,
        image_url: pImageUrl,
        base_price: Math.max(0, Number.parseInt(pBasePrice || "0", 10)),
        cost_price: pCostPrice.trim() ? Math.max(0, Number.parseInt(pCostPrice, 10)) : null,
        product_type: pType,
        has_sugar_option: pType === "MINUMAN" ? pSugar : false,
        has_ice_option: pType === "MINUMAN" ? pIce : false,
        track_stock: pTrackStock,
        is_available: editingProd && editingProd !== "NEW" ? editingProd.is_available : true,
        is_active: true,
        sizes: pType === "MINUMAN" ? pSizes.filter((s) => s.name.trim()) : [],
        topping_ids: pToppingIds,
        bundle_items: editingProd && editingProd !== "NEW" ? editingProd.bundle_items : [],
        initial_stock: Number.parseInt(pInitStock || "20", 10),
        min_stock: Number.parseInt(pMinStock || "5", 10),
      },
      currentUser.name
    );
    setSaving(false);
    if (!res.ok) {
      showToast(res.error ?? "Gagal menyimpan produk.", "error");
      return;
    }
    setEditingProd(null);
    await refreshData();
    showToast("Data menu berhasil disimpan ke cloud!");
  };

  const handleSaveStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockTarget || !currentUser) return;
    const res = await adjustInventoryStock({
      productId: stockTarget.id,
      mode: stockMode,
      amount: Number.parseInt(stockAmount || "0", 10),
      minStock: Number.parseInt(stockMin || "5", 10),
      note: stockNote,
      userName: currentUser.name,
    });
    if (!res.ok) {
      showToast(res.error ?? "Gagal memperbarui stok.", "error");
      return;
    }
    setStockTarget(null);
    await refreshData();
    showToast(`Stok ${stockTarget.name} berhasil diperbarui.`);
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-dark-coffee">Produk, Stok &amp; Promo</h1>
            <p className="text-xs text-muted-gray mt-0.5">
              Kelola katalog menu, unggah foto ke Supabase Cloud Storage, pantau stok &amp; mutasi, serta atur promo otomatis.
            </p>
          </div>
          {isAdmin ? (
            <button onClick={() => openProductForm("NEW")} className="rustic-btn-primary text-xs">
              <Plus className="h-4 w-4" />
              Tambah Menu Baru
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-warning-tint border border-warning-amber/30 px-3.5 py-2 text-xs font-bold text-warning-amber">
              <Lock className="h-3.5 w-3.5" />
              Mode Lihat Saja (Hak Akses Kasir)
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "MENU", label: `Menu (${products.length})`, icon: Tag },
              { id: "STOK", label: `Stok & Mutasi (${trackedProducts.length})`, icon: Boxes },
              { id: "MASTER", label: "Kategori & Topping", icon: Plus },
              { id: "PROMO", label: `Promo (${discounts.length})`, icon: Percent },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold border transition ${
                  tab === t.id
                    ? "bg-dark-coffee text-warm-cream border-dark-coffee shadow-sm"
                    : "bg-white text-coffee-brown border-soft-border hover:bg-warm-sand/60"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: MENU */}
        {tab === "MENU" && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {products.map((p) => (
              <div key={p.id} className="rustic-card overflow-hidden flex flex-col">
                <div className="flex gap-3.5 p-4">
                  <ProductArtwork
                    imageUrl={p.image_url}
                    productType={p.product_type}
                    alt={p.name}
                    className="w-24 h-24 rounded-2xl shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-extrabold text-sm text-dark-coffee truncate">{p.name}</h3>
                      <span className="rounded-full bg-warm-cream border border-soft-border px-2 py-0.5 text-[10px] font-bold text-coffee-brown shrink-0">
                        {p.category_name}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-gray line-clamp-2">{p.description}</p>
                    <div className="flex items-center gap-3 pt-1">
                      <span className="font-extrabold text-sm text-coffee-brown">
                        {formatRupiah(p.base_price)}
                      </span>
                      {p.cost_price !== null && (
                        <span className="text-[11px] text-muted-gray">
                          HPP: {formatRupiah(p.cost_price)}
                        </span>
                      )}
                    </div>
                    {p.sizes.length > 0 && (
                      <div className="text-[10px] text-muted-gray">
                        Ukuran: {p.sizes.map((s) => s.name).join(", ")}
                      </div>
                    )}
                  </div>
                </div>

                {isAdmin && (
                  <div className="px-4 py-2.5 bg-warm-cream/60 border-t border-soft-border flex items-center justify-between text-xs">
                    <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={p.is_available}
                        onChange={async (e) => {
                          await toggleProductAvailability(p.id, e.target.checked);
                          await refreshData();
                          showToast(`${p.name} ditandai ${e.target.checked ? "tersedia" : "habis"}.`);
                        }}
                        className="accent-dark-coffee h-4 w-4"
                      />
                      {p.is_available ? "Tersedia" : "Ditandai Habis"}
                    </label>
                    <button
                      onClick={() => openProductForm(p)}
                      className="inline-flex items-center gap-1 font-bold text-coffee-brown hover:text-dark-coffee"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* TAB 2: STOK & MUTASI */}
        {tab === "STOK" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rustic-card p-5 space-y-3">
              <h2 className="font-extrabold text-base text-dark-coffee">Saldo Stok Produk</h2>
              <div className="divide-y divide-soft-border">
                {trackedProducts.map((p) => {
                  const qty = p.inventory?.quantity ?? 0;
                  const min = p.inventory?.min_stock ?? 5;
                  const low = qty <= min;
                  return (
                    <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-sm text-dark-coffee flex items-center gap-2">
                          {p.name}
                          {low && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-warning-tint text-warning-amber px-2 py-0.5 text-[10px] font-extrabold">
                              <AlertTriangle className="h-3 w-3" />
                              Stok Rendah
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-muted-gray">
                          Min. peringatan: {min} pcs · {p.category_name}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`text-lg font-extrabold ${
                            qty === 0 ? "text-error-red" : low ? "text-warning-amber" : "text-dark-coffee"
                          }`}
                        >
                          {qty} <span className="text-xs font-semibold text-muted-gray">pcs</span>
                        </span>
                        {isAdmin && (
                          <button
                            onClick={() => {
                              setStockTarget(p);
                              setStockMode("RESTOCK");
                              setStockAmount("20");
                              setStockMin(String(min));
                              setStockNote("");
                            }}
                            className="rustic-btn-outline text-xs py-1.5 px-3"
                          >
                            Kelola
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 rustic-card p-5 space-y-3">
              <h2 className="font-extrabold text-base text-dark-coffee">Riwayat Mutasi Stok</h2>
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                {stockMovements.slice(0, 30).map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-soft-border bg-warm-cream/40 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-dark-coffee">{m.product_name}</span>
                      <span
                        className={
                          m.quantity_change >= 0 ? "text-success-green" : "text-error-red"
                        }
                      >
                        {m.quantity_change >= 0 ? `+${m.quantity_change}` : m.quantity_change} (Sisa{" "}
                        {m.quantity_after})
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-muted-gray">
                      <span>
                        {STOCK_MOVEMENT_LABELS[m.type]} · {m.user_name}
                      </span>
                      <span>{formatDateTimeID(m.created_at)}</span>
                    </div>
                    {m.note && <div className="text-[11px] text-coffee-brown italic">{m.note}</div>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: KATEGORI & TOPPING */}
        {tab === "MASTER" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rustic-card p-5 space-y-4">
              <h2 className="font-extrabold text-base text-dark-coffee">Master Kategori</h2>
              {isAdmin && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await saveCategory(newCatName);
                    if (!res.ok) return showToast(res.error ?? "Gagal", "error");
                    setNewCatName("");
                    await refreshData();
                    showToast("Kategori ditambahkan.");
                  }}
                  className="flex gap-2"
                >
                  <input
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Nama kategori baru..."
                    className="rustic-input text-xs"
                  />
                  <button type="submit" className="rustic-btn-primary text-xs shrink-0">
                    Tambah
                  </button>
                </form>
              )}
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => (
                  <span
                    key={c.id}
                    className="rounded-xl border border-soft-border bg-warm-cream px-3 py-2 text-xs font-bold text-dark-coffee"
                  >
                    {c.name}
                  </span>
                ))}
              </div>
            </div>

            <div className="rustic-card p-5 space-y-4">
              <h2 className="font-extrabold text-base text-dark-coffee">Master Topping</h2>
              {isAdmin && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await saveTopping(newTopName, Number.parseInt(newTopPrice || "0", 10));
                    if (!res.ok) return showToast(res.error ?? "Gagal", "error");
                    setNewTopName("");
                    await refreshData();
                    showToast("Topping ditambahkan.");
                  }}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                >
                  <input
                    value={newTopName}
                    onChange={(e) => setNewTopName(e.target.value)}
                    placeholder="Nama topping..."
                    className="rustic-input text-xs sm:col-span-1"
                  />
                  <input
                    type="number"
                    value={newTopPrice}
                    onChange={(e) => setNewTopPrice(e.target.value)}
                    placeholder="Harga (Rp)"
                    className="rustic-input text-xs"
                  />
                  <button type="submit" className="rustic-btn-primary text-xs">
                    Tambah Topping
                  </button>
                </form>
              )}
              <div className="divide-y divide-soft-border">
                {toppings.map((t) => (
                  <div key={t.id} className="py-2.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-dark-coffee">{t.name}</span>
                    <span className="font-extrabold text-coffee-brown">+{formatRupiah(t.price)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: PROMO */}
        {tab === "PROMO" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {isAdmin && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!promoName.trim()) return;
                  const res = await saveDiscount({
                    name: promoName.trim(),
                    type: promoType,
                    value: Number.parseInt(promoVal || "0", 10),
                    scope: promoScope,
                    product_id: promoScope === "PRODUCT" && promoProdId ? Number(promoProdId) : null,
                    min_purchase: Number.parseInt(promoMin || "0", 10),
                  });
                  if (!res.ok) return showToast(res.error ?? "Gagal simpan promo.", "error");
                  setPromoName("");
                  await refreshData();
                  showToast("Promo baru berhasil dibuat!");
                }}
                className="lg:col-span-5 rustic-card p-5 space-y-3 h-fit"
              >
                <h2 className="font-extrabold text-base text-dark-coffee">Buat Diskon / Promo Baru</h2>
                <input
                  required
                  value={promoName}
                  onChange={(e) => setPromoName(e.target.value)}
                  placeholder="Nama promo (mis. Diskon Jumat Berkah 15%)"
                  className="rustic-input text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={promoType}
                    onChange={(e) => setPromoType(e.target.value as DiscountType)}
                    className="rustic-input text-xs"
                  >
                    <option value="PERCENT">Persentase (%)</option>
                    <option value="NOMINAL">Nominal (Rp)</option>
                  </select>
                  <input
                    type="number"
                    required
                    min={1}
                    value={promoVal}
                    onChange={(e) => setPromoVal(e.target.value)}
                    placeholder="Nilai"
                    className="rustic-input text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={promoScope}
                    onChange={(e) => setPromoScope(e.target.value as DiscountScope)}
                    className="rustic-input text-xs"
                  >
                    <option value="ORDER">Diskon Transaksi</option>
                    <option value="PRODUCT">Promo Produk</option>
                    <option value="BUNDLE">Promo Semua Paket</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={promoMin}
                    onChange={(e) => setPromoMin(e.target.value)}
                    placeholder="Min. Belanja (Rp)"
                    className="rustic-input text-xs"
                  />
                </div>
                {promoScope === "PRODUCT" && (
                  <select
                    value={promoProdId}
                    onChange={(e) => setPromoProdId(e.target.value)}
                    className="rustic-input text-xs"
                  >
                    <option value="">-- Pilih Produk --</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                )}
                <button type="submit" className="rustic-btn-primary w-full text-xs">
                  Simpan Promo
                </button>
              </form>
            )}

            <div className={`${isAdmin ? "lg:col-span-7" : "lg:col-span-12"} rustic-card p-5 space-y-3`}>
              <h2 className="font-extrabold text-base text-dark-coffee">Daftar Promo Tersimpan</h2>
              <div className="space-y-2.5">
                {discounts.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-2xl border border-soft-border bg-warm-cream/40 p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-extrabold text-sm text-dark-coffee">{d.name}</div>
                      <div className="text-xs text-muted-gray mt-0.5">
                        Nilai:{" "}
                        <strong className="text-coffee-brown">
                          {d.type === "PERCENT" ? `${d.value}%` : formatRupiah(d.value)}
                        </strong>{" "}
                        · Cakupan: {d.scope}
                        {d.min_purchase > 0 ? ` · Min. ${formatRupiah(d.min_purchase)}` : ""}
                      </div>
                    </div>
                    {isAdmin ? (
                      <button
                        onClick={async () => {
                          await toggleDiscountActive(d.id, !d.is_active);
                          await refreshData();
                        }}
                        className={`rounded-full px-3 py-1 text-xs font-bold border transition ${
                          d.is_active
                            ? "bg-success-tint text-success-green border-success-green/30"
                            : "bg-white text-muted-gray border-soft-border"
                        }`}
                      >
                        {d.is_active ? "Aktif" : "Nonaktif"}
                      </button>
                    ) : (
                      <span className="text-xs font-bold text-muted-gray">
                        {d.is_active ? "Aktif" : "Nonaktif"}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Product Add/Edit Modal */}
      {editingProd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-coffee/60 backdrop-blur-sm p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-lg rounded-3xl bg-white border border-soft-border shadow-rustic-lg overflow-hidden my-auto"
          >
            <div className="px-6 py-4 bg-dark-coffee text-warm-cream flex items-center justify-between">
              <h3 className="font-extrabold text-base">
                {editingProd === "NEW" ? "Tambah Menu Baru" : `Edit ${editingProd.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingProd(null)}
                className="h-8 w-8 rounded-lg bg-white/10 flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 space-y-3.5 max-h-[75vh] overflow-y-auto text-xs">
              {/* Cloud Storage Image Upload */}
              <div className="flex items-center gap-4">
                <ProductArtwork
                  imageUrl={pImageUrl}
                  productType={pType}
                  alt={pName || "Preview"}
                  className="w-20 h-20 rounded-2xl shrink-0 border border-soft-border"
                />
                <div className="space-y-1.5">
                  <div className="font-bold text-dark-coffee">Foto Menu (Supabase Cloud Storage)</div>
                  <label className="rustic-btn-outline text-xs py-1.5 px-3 cursor-pointer inline-flex">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingPhoto ? "Mengunggah..." : "Unggah Foto"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <div className="text-[11px] text-muted-gray">
                    Disimpan di bucket <code className="font-mono">pos-media/products</code>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-dark-coffee">Nama Menu *</label>
                  <input
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    className="rustic-input mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="font-bold text-dark-coffee">Kategori</label>
                  <select
                    value={pCatId}
                    onChange={(e) => setPCatId(Number(e.target.value))}
                    className="rustic-input mt-1 text-xs"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-dark-coffee">Deskripsi Singkat</label>
                <input
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  className="rustic-input mt-1 text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="font-bold text-dark-coffee">Tipe</label>
                  <select
                    value={pType}
                    onChange={(e) => setPType(e.target.value as ProductType)}
                    className="rustic-input mt-1 text-xs"
                  >
                    <option value="MINUMAN">Minuman</option>
                    <option value="MAKANAN">Makanan</option>
                    <option value="PAKET">Paket</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-dark-coffee">Harga Jual (Rp) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={pBasePrice}
                    onChange={(e) => setPBasePrice(e.target.value)}
                    className="rustic-input mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="font-bold text-dark-coffee">Modal/HPP (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={pCostPrice}
                    onChange={(e) => setPCostPrice(e.target.value)}
                    placeholder="Opsional"
                    className="rustic-input mt-1 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                {pType === "MINUMAN" && (
                  <>
                    <label className="inline-flex items-center gap-2 font-bold">
                      <input
                        type="checkbox"
                        checked={pSugar}
                        onChange={(e) => setPSugar(e.target.checked)}
                        className="accent-dark-coffee"
                      />
                      Opsi Gula
                    </label>
                    <label className="inline-flex items-center gap-2 font-bold">
                      <input
                        type="checkbox"
                        checked={pIce}
                        onChange={(e) => setPIce(e.target.checked)}
                        className="accent-dark-coffee"
                      />
                      Opsi Es
                    </label>
                  </>
                )}
                <label className="inline-flex items-center gap-2 font-bold">
                  <input
                    type="checkbox"
                    checked={pTrackStock}
                    onChange={(e) => setPTrackStock(e.target.checked)}
                    className="accent-dark-coffee"
                  />
                  Lacak Stok
                </label>
              </div>

              {pTrackStock && editingProd === "NEW" && (
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-warm-cream p-3">
                  <div>
                    <label className="font-bold">Stok Awal</label>
                    <input
                      type="number"
                      min={0}
                      value={pInitStock}
                      onChange={(e) => setPInitStock(e.target.value)}
                      className="rustic-input mt-1 text-xs"
                    />
                  </div>
                  <div>
                    <label className="font-bold">Batas Min. Stok</label>
                    <input
                      type="number"
                      min={0}
                      value={pMinStock}
                      onChange={(e) => setPMinStock(e.target.value)}
                      className="rustic-input mt-1 text-xs"
                    />
                  </div>
                </div>
              )}

              {/* Toppings multi-select */}
              <div>
                <label className="font-bold text-dark-coffee">Topping yang Tersedia</label>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {toppings.map((t) => {
                    const checked = pToppingIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          setPToppingIds((prev) =>
                            checked ? prev.filter((id) => id !== t.id) : [...prev, t.id]
                          )
                        }
                        className={`rounded-full px-3 py-1 border font-bold transition ${
                          checked
                            ? "bg-dark-coffee text-warm-cream border-dark-coffee"
                            : "bg-warm-cream text-coffee-brown border-soft-border"
                        }`}
                      >
                        {t.name} (+{formatRupiah(t.price)})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-soft-border">
                <button
                  type="button"
                  onClick={() => setEditingProd(null)}
                  className="rustic-btn-outline text-xs"
                >
                  Batal
                </button>
                <button type="submit" disabled={saving} className="rustic-btn-primary text-xs">
                  {saving ? "Menyimpan..." : "Simpan Produk"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {stockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-coffee/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveStock}
            className="w-full max-w-md rounded-3xl bg-white border border-soft-border p-6 space-y-4 shadow-rustic-lg text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-dark-coffee">
                Kelola Stok: {stockTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setStockTarget(null)}
                className="h-8 w-8 rounded-lg border border-soft-border flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(["RESTOCK", "ADJUSTMENT"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setStockMode(m)}
                  className={`rounded-xl py-2 font-bold border ${
                    stockMode === m
                      ? "bg-dark-coffee text-warm-cream border-dark-coffee"
                      : "bg-warm-cream text-coffee-brown border-soft-border"
                  }`}
                >
                  {m === "RESTOCK" ? "Tambah (Restock)" : "Set Ulang (Opname)"}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold">
                  {stockMode === "RESTOCK" ? "Jumlah Tambah" : "Jumlah Akhir"}
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={stockAmount}
                  onChange={(e) => setStockAmount(e.target.value)}
                  className="rustic-input mt-1 text-xs"
                />
              </div>
              <div>
                <label className="font-bold">Min. Peringatan</label>
                <input
                  type="number"
                  min={0}
                  value={stockMin}
                  onChange={(e) => setStockMin(e.target.value)}
                  className="rustic-input mt-1 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="font-bold">Catatan Mutasi</label>
              <input
                value={stockNote}
                onChange={(e) => setStockNote(e.target.value)}
                placeholder="Contoh: Kiriman gorengan sore"
                className="rustic-input mt-1 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStockTarget(null)}
                className="rustic-btn-outline text-xs"
              >
                Batal
              </button>
              <button type="submit" className="rustic-btn-primary text-xs">
                Simpan Perubahan Stok
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
