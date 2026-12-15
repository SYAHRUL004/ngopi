"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Clock,
  Cloud,
  CloudOff,
  Coffee,
  ClipboardList,
  LogOut,
  Package,
  RefreshCw,
  Settings,
  ShieldCheck,
  Store,
  Wallet,
  X,
} from "lucide-react";
import { usePos } from "@/context/PosContext";
import { BrandHeaderLockup } from "./BrandLogo";
import { formatDateID, formatRupiah, formatTimeID } from "@/lib/money";

const NAV_ITEMS = [
  { href: "/kasir", label: "Kasir", icon: Coffee, roles: ["ADMIN", "KASIR"] },
  { href: "/pesanan", label: "Pesanan", icon: ClipboardList, roles: ["ADMIN", "KASIR"] },
  { href: "/produk", label: "Produk & Stok", icon: Package, roles: ["ADMIN", "KASIR"] },
  { href: "/laporan", label: "Laporan", icon: BarChart3, roles: ["ADMIN", "KASIR"] },
  { href: "/shift", label: "Shift Kas", icon: Wallet, roles: ["ADMIN", "KASIR"] },
  { href: "/cloud", label: "Cloud Control", icon: Cloud, roles: ["ADMIN", "KASIR"] },
  { href: "/pengaturan", label: "Pengaturan", icon: Settings, roles: ["ADMIN", "KASIR"] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    currentUser,
    loading,
    mode,
    realtimeStatus,
    orders,
    shifts,
    settings,
    logout,
    refreshData,
    toasts,
    dismissToast,
  } = usePos();

  const [now, setNow] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showSetupModal, setShowSetupModal] = useState(false);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!loading && !currentUser) {
      router.replace("/login");
    }
  }, [loading, currentUser, router]);

  if (loading || !currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-warm-cream">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 rounded-full border-4 border-caramel border-t-transparent animate-spin" />
          <p className="text-sm font-semibold text-coffee-brown">Memuat Angkringan 6 SKS Cloud POS...</p>
        </div>
      </div>
    );
  }

  const activeOrdersCount = orders.filter(
    (o) => o.status === "MENUNGGU" || o.status === "DIPROSES" || o.status === "SIAP"
  ).length;
  const openShift = shifts.find((s) => s.status === "OPEN");
  const todayStr = new Date().toDateString();
  const todayRevenue = orders
    .filter((o) => o.status !== "DIBATALKAN" && new Date(o.created_at).toDateString() === todayStr)
    .reduce((sum, o) => sum + o.total, 0);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await refreshData();
    setTimeout(() => setRefreshing(false), 350);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-warm-cream text-dark-coffee">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-dark-coffee text-warm-cream border-r border-coffee-brown/40 z-30">
        <div className="p-5 border-b border-white/10">
          <BrandHeaderLockup
            title={settings.business_name}
            subtitle={settings.tagline}
            logoSize={40}
            lightText
          />
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "bg-caramel text-white shadow-sm"
                    : "text-warm-sand/80 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.href === "/pesanan" && activeOrdersCount > 0 && (
                  <span className="rounded-full bg-error-red px-2 py-0.5 text-[10px] font-bold text-white">
                    {activeOrdersCount}
                  </span>
                )}
                {item.href === "/cloud" && (
                  <span
                    className={`h-2 w-2 rounded-full ${
                      mode === "SUPABASE_CLOUD" ? "bg-emerald-400" : "bg-amber-300"
                    }`}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="rounded-xl bg-white/10 p-3 text-xs space-y-1">
            <div className="flex items-center justify-between text-warm-sand/70">
              <span>Omzet Hari Ini</span>
              <Store className="h-3.5 w-3.5 text-caramel" />
            </div>
            <div className="text-base font-extrabold text-white">{formatRupiah(todayRevenue)}</div>
            <div className="text-[11px] text-warm-sand/70">
              Shift:{" "}
              <span className={openShift ? "text-emerald-300 font-semibold" : "text-amber-300"}>
                {openShift ? `Aktif (${openShift.opened_by_name})` : "Belum Dibuka"}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">{currentUser.name}</div>
              <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-caramel">
                <ShieldCheck className="h-3 w-3" />
                {currentUser.role === "ADMIN" ? "Admin / Owner" : "Kasir"}
              </div>
            </div>
            <button
              onClick={logout}
              title="Keluar"
              className="h-9 w-9 rounded-xl bg-white/10 hover:bg-error-red/80 flex items-center justify-center text-warm-cream transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-h-screen">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-warm-cream/90 backdrop-blur-md border-b border-soft-border px-4 lg:px-6 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="lg:hidden">
              <BrandHeaderLockup
                title={settings.business_name}
                subtitle={`${currentUser.name} · ${currentUser.role}`}
                logoSize={34}
              />
            </div>

            <div className="hidden lg:flex items-center gap-3 text-xs text-muted-gray">
              <span className="inline-flex items-center gap-1.5 font-semibold text-dark-coffee">
                <Clock className="h-4 w-4 text-caramel" />
                {now ? `${formatDateID(now)} · ${formatTimeID(now)} WIB` : "Memuat waktu..."}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowSetupModal(true)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border transition ${
                  mode === "SUPABASE_CLOUD"
                    ? "bg-success-tint text-success-green border-success-green/30"
                    : "bg-warning-tint text-warning-amber border-warning-amber/30 hover:bg-warning-amber/15"
                }`}
              >
                {mode === "SUPABASE_CLOUD" ? (
                  <>
                    <Cloud className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Supabase Cloud</span>
                    <span className="h-2 w-2 rounded-full bg-success-green animate-pulse" />
                  </>
                ) : (
                  <>
                    <CloudOff className="h-3.5 w-3.5" />
                    <span>Demo Sandbox</span>
                  </>
                )}
              </button>

              <span
                className={`hidden md:inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold border ${
                  realtimeStatus === "CONNECTED"
                    ? "bg-info-tint text-info-blue border-info-blue/25"
                    : "bg-white text-muted-gray border-soft-border"
                }`}
              >
                Stream: {realtimeStatus === "CONNECTED" ? "Realtime Live" : "Simulasi"}
              </span>

              <button
                onClick={handleManualRefresh}
                title="Sinkronkan Data Cloud"
                className="h-9 w-9 rounded-xl border border-soft-border bg-white flex items-center justify-center text-coffee-brown hover:bg-warm-sand transition"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              </button>

              <button
                onClick={logout}
                title="Keluar"
                className="lg:hidden h-9 w-9 rounded-xl border border-soft-border bg-white flex items-center justify-center text-error-red"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-6 pb-24 lg:pb-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-soft-border px-1 py-1.5 flex items-center justify-around shadow-rustic-lg">
        {NAV_ITEMS.slice(0, 6).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-xl text-[10px] font-bold transition ${
                active ? "text-dark-coffee bg-caramel-tint" : "text-muted-gray"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-[54px]">{item.label.split(" ")[0]}</span>
              {item.href === "/pesanan" && activeOrdersCount > 0 && (
                <span className="absolute -top-0.5 right-1 h-4 min-w-[16px] px-1 rounded-full bg-error-red text-white text-[9px] flex items-center justify-center">
                  {activeOrdersCount}
                </span>
              )}
            </Link>
          );
        })}
        <Link
          href="/pengaturan"
          className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-xl text-[10px] font-bold ${
            pathname === "/pengaturan" ? "text-dark-coffee bg-caramel-tint" : "text-muted-gray"
          }`}
        >
          <Settings className="h-4 w-4" />
          <span>Set</span>
        </Link>
      </nav>

      {/* Toast Container */}
      <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 space-y-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-semibold shadow-rustic-lg border ${
              t.type === "error"
                ? "bg-error-tint text-error-red border-error-red/30"
                : t.type === "info"
                  ? "bg-info-tint text-info-blue border-info-blue/30"
                  : "bg-dark-coffee text-warm-cream border-coffee-brown"
            }`}
          >
            <span>{t.text}</span>
            <button onClick={() => dismissToast(t.id)} className="opacity-70 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Cloud Connection Info Modal */}
      {showSetupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-coffee/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white border border-soft-border shadow-rustic-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-lg text-dark-coffee flex items-center gap-2">
                <Cloud className="h-5 w-5 text-caramel" />
                Status Koneksi Cloud (Vercel + Supabase)
              </h3>
              <button
                onClick={() => setShowSetupModal(false)}
                className="h-8 w-8 rounded-lg border border-soft-border flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {mode === "SUPABASE_CLOUD" ? (
              <div className="rounded-2xl bg-success-tint border border-success-green/30 p-4 text-sm text-dark-coffee space-y-1">
                <div className="font-bold text-success-green">Terhubung ke Supabase Cloud!</div>
                <p className="text-xs text-muted-gray">
                  Seluruh transaksi, katalog, inventori, audit keamanan, penyimpanan objek (bucket{" "}
                  <code className="font-mono">pos-media</code>), dan streaming WebSocket berjalan live di Supabase PostgreSQL.
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="rounded-2xl bg-warning-tint border border-warning-amber/30 p-4 text-xs text-dark-coffee">
                  Saat ini berjalan di <strong>Mode Demo Sandbox (LocalStorage)</strong> karena variabel{" "}
                  <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> belum diisi.
                </div>
                <ol className="list-decimal list-inside space-y-2 text-xs text-muted-gray">
                  <li>
                    Buat project gratis di <strong>Supabase.com</strong>, lalu buka <strong>SQL Editor</strong> dan jalankan file{" "}
                    <code className="font-mono text-dark-coffee">supabase/full_setup.sql</code>.
                  </li>
                  <li>
                    Salin <strong>Project URL</strong> dan <strong>anon public key</strong> dari{" "}
                    <em>Project Settings → API</em>.
                  </li>
                  <li>
                    Masukkan ke <strong>Vercel → Project Settings → Environment Variables</strong> (atau{" "}
                    <code className="font-mono">.env.local</code>):{" "}
                    <code className="font-mono text-dark-coffee">NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
                    <code className="font-mono text-dark-coffee">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, lalu Redeploy!
                  </li>
                </ol>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Link
                href="/cloud"
                onClick={() => setShowSetupModal(false)}
                className="rustic-btn-caramel text-xs"
              >
                Buka Cloud Control Center
              </Link>
              <button onClick={() => setShowSetupModal(false)} className="rustic-btn-outline text-xs">
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
