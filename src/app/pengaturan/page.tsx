"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  Download,
  KeyRound,
  Lock,
  QrCode,
  RotateCcw,
  Save,
  Store,
  Upload,
  UserPlus,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { usePos } from "@/context/PosContext";
import { UserRole } from "@/lib/types";
import {
  saveBusinessSettings,
  savePosUser,
  uploadToCloudStorage,
} from "@/lib/pos-service";

export default function PengaturanPage() {
  const { currentUser, users, settings, snapshot, mode, refreshData, resetDemo, showToast } =
    usePos();
  const isAdmin = currentUser?.role === "ADMIN";

  // Business form
  const [businessName, setBusinessName] = useState(settings.business_name);
  const [tagline, setTagline] = useState(settings.tagline);
  const [address, setAddress] = useState(settings.address);
  const [phone, setPhone] = useState(settings.phone);
  const [receiptFooter, setReceiptFooter] = useState(settings.receipt_footer);
  const [txPrefix, setTxPrefix] = useState(settings.transaction_prefix);
  const [extraFeeLabel, setExtraFeeLabel] = useState(settings.extra_fee_label);
  const [defaultExtraFee, setDefaultExtraFee] = useState(String(settings.default_extra_fee));
  const [stockEnabled, setStockEnabled] = useState(settings.stock_enabled);

  // Payment form
  const [qrisImageUrl, setQrisImageUrl] = useState<string | null>(settings.qris_image_url);
  const [qrisNmid, setQrisNmid] = useState(settings.qris_nmid);
  const [bankName, setBankName] = useState(settings.bank_name);
  const [bankNumber, setBankNumber] = useState(settings.bank_account_number);
  const [bankHolder, setBankHolder] = useState(settings.bank_account_holder);

  // New user form
  const [uName, setUName] = useState("");
  const [uUsername, setUUsername] = useState("");
  const [uEmail, setUEmail] = useState("");
  const [uRole, setURole] = useState<UserRole>("KASIR");
  const [uPin, setUPin] = useState("");

  // Change own PIN
  const [newOwnPin, setNewOwnPin] = useState("");

  const [uploadingQris, setUploadingQris] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBusinessName(settings.business_name);
    setTagline(settings.tagline);
    setAddress(settings.address);
    setPhone(settings.phone);
    setReceiptFooter(settings.receipt_footer);
    setTxPrefix(settings.transaction_prefix);
    setExtraFeeLabel(settings.extra_fee_label);
    setDefaultExtraFee(String(settings.default_extra_fee));
    setStockEnabled(settings.stock_enabled);
    setQrisImageUrl(settings.qris_image_url);
    setQrisNmid(settings.qris_nmid);
    setBankName(settings.bank_name);
    setBankNumber(settings.bank_account_number);
    setBankHolder(settings.bank_account_holder);
  }, [settings]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isAdmin) return;
    setSaving(true);
    const res = await saveBusinessSettings(
      {
        business_name: businessName.trim() || "ANGKRINGAN 6 SKS",
        tagline: tagline.trim(),
        address: address.trim(),
        phone: phone.trim(),
        receipt_footer: receiptFooter.trim(),
        transaction_prefix: txPrefix.trim().toUpperCase() || "A6S",
        extra_fee_label: extraFeeLabel.trim() || "Biaya Tambahan",
        default_extra_fee: Math.max(0, Number.parseInt(defaultExtraFee || "0", 10)),
        stock_enabled: stockEnabled,
      },
      currentUser.name
    );
    setSaving(false);
    if (!res.ok) return showToast(res.error ?? "Gagal simpan pengaturan.", "error");
    await refreshData();
    showToast("Profil usaha berhasil diperbarui di cloud!");
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isAdmin) return;
    setSaving(true);
    const res = await saveBusinessSettings(
      {
        qris_image_url: qrisImageUrl,
        qris_nmid: qrisNmid.trim(),
        bank_name: bankName.trim(),
        bank_account_number: bankNumber.trim(),
        bank_account_holder: bankHolder.trim(),
      },
      currentUser.name
    );
    setSaving(false);
    if (!res.ok) return showToast(res.error ?? "Gagal simpan pembayaran.", "error");
    await refreshData();
    showToast("QRIS & rekening transfer berhasil disimpan!");
  };

  const handleQrisUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQris(true);
    const res = await uploadToCloudStorage(file, "qris");
    setUploadingQris(false);
    if (!res.ok) return showToast(res.error, "error");
    setQrisImageUrl(res.publicUrl);
    showToast("Gambar QRIS berhasil diunggah ke Cloud Storage! Klik Simpan untuk menerapkan.");
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isAdmin) return;
    const res = await savePosUser({
      name: uName,
      username: uUsername,
      email: uEmail,
      role: uRole,
      pin: uPin,
      is_active: true,
      actorName: currentUser.name,
    });
    if (!res.ok) return showToast(res.error ?? "Gagal membuat akun.", "error");
    setUName("");
    setUUsername("");
    setUEmail("");
    setUPin("");
    await refreshData();
    showToast("Akun baru berhasil dibuat!");
  };

  const handleChangeOwnPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || newOwnPin.length < 4) {
      return showToast("PIN baru minimal 4 digit.", "error");
    }
    const res = await savePosUser({
      id: currentUser.id,
      name: currentUser.name,
      username: currentUser.username,
      email: currentUser.email ?? "",
      role: currentUser.role,
      pin: newOwnPin,
      is_active: true,
      actorName: currentUser.name,
    });
    if (!res.ok) return showToast(res.error ?? "Gagal ubah PIN.", "error");
    setNewOwnPin("");
    showToast("PIN akun Anda berhasil diperbarui!");
  };

  const handleExportCloudJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      source: mode,
      settings: snapshot.settings,
      categories: snapshot.categories,
      products: snapshot.products,
      discounts: snapshot.discounts,
      orders: snapshot.orders,
      shifts: snapshot.shifts,
      stockMovements: snapshot.stockMovements,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `backup-angkringan6sks-cloud-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup JSON cloud berhasil diunduh!");
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-dark-coffee">Pengaturan Sistem &amp; Akun</h1>
            <p className="text-xs text-muted-gray mt-0.5">
              Kelola profil kedai, QRIS &amp; rekening transfer, akun pengguna (RBAC), dan backup data cloud.
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={handleExportCloudJson} className="rustic-btn-outline text-xs">
              <Download className="h-4 w-4" />
              Backup JSON
            </button>
            {mode === "DEMO_SANDBOX" && (
              <button onClick={resetDemo} className="rustic-btn-outline text-xs text-warning-amber">
                <RotateCcw className="h-4 w-4" />
                Reset Demo
              </button>
            )}
          </div>
        </div>

        {/* Own Account & Change PIN */}
        <div className="rustic-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-dark-coffee text-caramel flex items-center justify-center font-extrabold">
              {currentUser?.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="font-extrabold text-dark-coffee">{currentUser?.name}</div>
              <div className="text-xs text-muted-gray">
                @{currentUser?.username} · Role: <strong>{currentUser?.role}</strong>
              </div>
            </div>
          </div>

          <form onSubmit={handleChangeOwnPin} className="flex items-center gap-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={newOwnPin}
              onChange={(e) => setNewOwnPin(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
              placeholder="PIN baru (4–6 digit)"
              className="rustic-input text-xs w-44"
            />
            <button type="submit" className="rustic-btn-primary text-xs shrink-0">
              <KeyRound className="h-3.5 w-3.5" />
              Ubah PIN
            </button>
          </form>
        </div>

        {!isAdmin ? (
          <div className="rustic-card p-6 flex items-center gap-3 text-warning-amber bg-warning-tint/40">
            <Lock className="h-5 w-5 shrink-0" />
            <div className="text-xs font-bold">
              Pengaturan profil usaha, QRIS, rekening transfer, dan manajemen user hanya dapat diakses oleh peran{" "}
              <span className="underline">ADMIN / OWNER</span> (Cloud Security RBAC).
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Business Settings */}
            <form onSubmit={handleSaveProfile} className="rustic-card p-5 space-y-3.5 text-xs">
              <div className="flex items-center gap-2 font-extrabold text-base text-dark-coffee">
                <Store className="h-5 w-5 text-caramel" />
                Profil Usaha &amp; Struk
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold">Nama Usaha</label>
                  <input
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="rustic-input mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="font-bold">Tagline</label>
                  <input
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    className="rustic-input mt-1 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold">Alamat</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="rustic-input mt-1 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold">No. Telepon</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="rustic-input mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="font-bold">Prefix No. Transaksi</label>
                  <input
                    value={txPrefix}
                    onChange={(e) => setTxPrefix(e.target.value)}
                    className="rustic-input mt-1 text-xs font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold">Footer Struk</label>
                <input
                  value={receiptFooter}
                  onChange={(e) => setReceiptFooter(e.target.value)}
                  className="rustic-input mt-1 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold">Label Biaya Tambahan</label>
                  <input
                    value={extraFeeLabel}
                    onChange={(e) => setExtraFeeLabel(e.target.value)}
                    className="rustic-input mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="font-bold">Biaya Tambahan Default (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={defaultExtraFee}
                    onChange={(e) => setDefaultExtraFee(e.target.value)}
                    className="rustic-input mt-1 text-xs"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 font-bold pt-1">
                <input
                  type="checkbox"
                  checked={stockEnabled}
                  onChange={(e) => setStockEnabled(e.target.checked)}
                  className="accent-dark-coffee h-4 w-4"
                />
                Aktifkan Pelacakan &amp; Pemotongan Stok Otomatis
              </label>
              <button type="submit" disabled={saving} className="rustic-btn-primary text-xs">
                <Save className="h-4 w-4" />
                Simpan Profil Usaha
              </button>
            </form>

            {/* QRIS & Transfer Settings */}
            <form onSubmit={handleSavePayment} className="rustic-card p-5 space-y-3.5 text-xs">
              <div className="flex items-center gap-2 font-extrabold text-base text-dark-coffee">
                <QrCode className="h-5 w-5 text-caramel" />
                Pembayaran QRIS &amp; Transfer Bank
              </div>

              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrisImageUrl || "/images/qris-default.jpg"}
                  alt="Preview QRIS"
                  className="w-24 h-24 object-contain rounded-xl border border-soft-border bg-warm-cream p-1.5 shrink-0"
                />
                <div className="space-y-1.5">
                  <div className="font-bold text-dark-coffee">Gambar QRIS (Supabase Storage)</div>
                  <label className="rustic-btn-outline text-xs py-1.5 px-3 cursor-pointer inline-flex">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingQris ? "Mengunggah..." : "Unggah Gambar QRIS"}
                    <input type="file" accept="image/*" onChange={handleQrisUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div>
                <label className="font-bold">NMID QRIS</label>
                <input
                  value={qrisNmid}
                  onChange={(e) => setQrisNmid(e.target.value)}
                  className="rustic-input mt-1 text-xs font-mono"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5" /> Nama Bank
                  </label>
                  <input
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="rustic-input mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="font-bold">Nomor Rekening</label>
                  <input
                    value={bankNumber}
                    onChange={(e) => setBankNumber(e.target.value)}
                    className="rustic-input mt-1 text-xs font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold">Atas Nama Pemilik Rekening</label>
                <input
                  value={bankHolder}
                  onChange={(e) => setBankHolder(e.target.value)}
                  className="rustic-input mt-1 text-xs"
                />
              </div>

              <button type="submit" disabled={saving} className="rustic-btn-caramel text-xs">
                <Save className="h-4 w-4" />
                Simpan QRIS &amp; Rekening
              </button>
            </form>

            {/* User Management */}
            <div className="lg:col-span-2 rustic-card p-5 space-y-4 text-xs">
              <div className="flex items-center gap-2 font-extrabold text-base text-dark-coffee">
                <Users className="h-5 w-5 text-caramel" />
                Manajemen Akun &amp; Hak Akses (RBAC)
              </div>

              <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
                <input
                  required
                  value={uName}
                  onChange={(e) => setUName(e.target.value)}
                  placeholder="Nama Lengkap"
                  className="rustic-input text-xs"
                />
                <input
                  required
                  value={uUsername}
                  onChange={(e) => setUUsername(e.target.value)}
                  placeholder="Username"
                  className="rustic-input text-xs"
                />
                <input
                  type="email"
                  value={uEmail}
                  onChange={(e) => setUEmail(e.target.value)}
                  placeholder="Email (opsional)"
                  className="rustic-input text-xs"
                />
                <select
                  value={uRole}
                  onChange={(e) => setURole(e.target.value as UserRole)}
                  className="rustic-input text-xs"
                >
                  <option value="KASIR">Kasir</option>
                  <option value="ADMIN">Admin / Owner</option>
                </select>
                <input
                  required
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={uPin}
                  onChange={(e) => setUPin(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
                  placeholder="PIN (4–6 digit)"
                  className="rustic-input text-xs"
                />
                <button type="submit" className="rustic-btn-primary text-xs">
                  <UserPlus className="h-3.5 w-3.5" />
                  Tambah
                </button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-2xl border border-soft-border bg-warm-cream/40 p-3.5 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-extrabold text-dark-coffee">{u.name}</div>
                      <div className="text-[11px] text-muted-gray">
                        @{u.username} · {u.email || "PIN-only"}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        u.role === "ADMIN"
                          ? "bg-dark-coffee text-caramel"
                          : "bg-info-tint text-info-blue"
                      }`}
                    >
                      {u.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
