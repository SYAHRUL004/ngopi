"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Delete, Eye, EyeOff } from "lucide-react";
import { usePos } from "@/context/PosContext";
import { AngkringanLogoMark } from "@/components/BrandLogo";
import {
  loginWithPin,
  loginWithSupabaseEmail,
  registerSupabaseEmail,
} from "@/lib/pos-service";
import { UserRole } from "@/lib/types";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export default function LoginPage() {
  const router = useRouter();
  const { currentUser, users, mode, settings, setSessionUser, refreshData, showToast } = usePos();

  const [tab, setTab] = useState<"PIN" | "EMAIL" | "REGISTER">("PIN");
  const [selectedUsername, setSelectedUsername] = useState("admin");
  const [pin, setPin] = useState("");
  const [email, setEmail] = useState("admin@angkringan6sks.id");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [regName, setRegName] = useState("");
  const [regRole, setRegRole] = useState<UserRole>("KASIR");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [clockLabel, setClockLabel] = useState("");

  const pinInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (currentUser) {
      router.replace("/kasir");
    }
  }, [currentUser, router]);

  useEffect(() => {
    if (users.length > 0 && !users.some((u) => u.username === selectedUsername)) {
      setSelectedUsername(users[0].username);
    }
  }, [users, selectedUsername]);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const dateStr = new Intl.DateTimeFormat("id-ID", {
        weekday: "short",
        day: "numeric",
        month: "short",
      }).format(now);
      const timeStr = new Intl.DateTimeFormat("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(now);
      setClockLabel(`${dateStr} · ${timeStr} WIB`);
    };
    updateClock();
    const id = setInterval(updateClock, 15000);
    return () => clearInterval(id);
  }, []);

  const handlePinDigit = (d: string) => {
    if (pin.length >= 6 || submitting) return;
    setError(null);
    setPin((prev) => prev + d);
  };

  const handlePinSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (pin.length < 4) {
      setError("Masukkan PIN minimal 4 digit.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const res = await loginWithPin(selectedUsername, pin);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
      setPin("");
      pinInputRef.current?.focus();
      return;
    }
    setSessionUser(res.user);
    await refreshData();
    showToast(`Selamat datang, ${res.user.name}.`);
    router.replace("/kasir");
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const res = await loginWithSupabaseEmail(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setSessionUser(res.user);
    await refreshData();
    showToast(`Berhasil masuk sebagai ${res.user.name}.`);
    router.replace("/kasir");
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !email.trim() || password.length < 6) {
      setError("Nama lengkap, email valid, dan password minimal 6 karakter wajib diisi.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setInfo(null);
    const res = await registerSupabaseEmail({
      name: regName.trim(),
      email: email.trim(),
      password,
      role: regRole,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (res.user) {
      setSessionUser(res.user);
      await refreshData();
      showToast(res.message);
      router.replace("/kasir");
    } else {
      setInfo(res.message);
      setTab("EMAIL");
    }
  };

  const switchTab = (next: "PIN" | "EMAIL" | "REGISTER") => {
    setTab(next);
    setError(null);
    setInfo(null);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#FCF9F5] text-[#231812]">
      {/* Left Panel: Full-Bleed Editorial Hospitality Photography */}
      <section className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative overflow-hidden bg-[#18110D] flex-col justify-between p-10 xl:p-14">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/login-hero.jpg"
          alt="Meja bar kopi Angkringan 6 SKS"
          className="absolute inset-0 h-full w-full object-cover object-center scale-[1.01]"
        />
        {/* Calibrated multi-stop vignette keeping the coffee cups crisp & luminous */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(20,13,9,0.78) 0%, rgba(20,13,9,0.22) 34%, rgba(20,13,9,0.18) 56%, rgba(18,12,8,0.88) 84%, rgba(15,10,7,0.96) 100%)",
          }}
        />

        {/* Top Brand Row */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <AngkringanLogoMark size={38} darkContainer={false} className="shadow-md" />
            <div>
              <div className="text-[13px] font-bold tracking-[0.18em] uppercase text-[#FAF5EE]">
                {settings.business_name}
              </div>
              <div className="text-[11px] text-[#E6D9C9]/75 font-medium">
                {settings.tagline}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-medium text-[#F5EDE3]/80">
            <span
              className={`h-2 w-2 rounded-full ${
                mode === "SUPABASE_CLOUD" ? "bg-emerald-400" : "bg-amber-300"
              }`}
            />
            <span>{mode === "SUPABASE_CLOUD" ? "Online · Sinkronisasi Aktif" : "Mode Sandbox"}</span>
          </div>
        </div>

        {/* Bottom Editorial Copy */}
        <div className="relative z-10 max-w-xl">
          <h1 className="font-serif text-[40px] xl:text-[48px] leading-[1.08] tracking-[-0.015em] text-[#FAF5EE] font-normal">
            Dari cangkir pertama hingga tutup shift,{" "}
            <span className="italic text-[#E4B887]">semuanya tertata.</span>
          </h1>
          <p className="mt-4 text-[14px] leading-relaxed text-[#E7DDD1]/80 max-w-md font-normal">
            Sistem kasir, antrean dapur, pencatatan stok, dan rekap harian kedai yang
            tersinkronisasi otomatis di setiap perangkat.
          </p>

          <div className="mt-8 pt-5 border-t border-white/15 grid grid-cols-3 gap-6 max-w-lg">
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#D7C8B8]/65 font-semibold">
                Outlet
              </div>
              <div className="text-xs font-medium text-[#FAF5EE] mt-1 truncate">
                {settings.address || "Jl. Kaliurang Km. 6"}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#D7C8B8]/65 font-semibold">
                Layanan
              </div>
              <div className="text-xs font-medium text-[#FAF5EE] mt-1">
                Kasir · Dapur · Stok
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#D7C8B8]/65 font-semibold">
                Penyimpanan
              </div>
              <div className="text-xs font-medium text-[#FAF5EE] mt-1">
                {mode === "SUPABASE_CLOUD" ? "Cloud Real-time" : "Lokal Demo"}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Right Panel: Clean Architectural Sign-In Workspace */}
      <section className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between min-h-screen px-6 py-6 sm:px-12 lg:px-12 xl:px-16">
        {/* Top Quiet Bar */}
        <header className="flex items-center justify-between">
          <div className="flex lg:hidden items-center gap-2.5">
            <AngkringanLogoMark size={34} />
            <div>
              <div className="text-xs font-extrabold tracking-[0.12em] uppercase text-[#231812]">
                {settings.business_name}
              </div>
              <div className="text-[11px] text-[#85786E]">{settings.tagline}</div>
            </div>
          </div>

          <div className="hidden lg:block text-xs font-medium text-[#85786E]">
            {clockLabel || "Terminal Kasir"}
          </div>

          <div className="text-[11px] font-medium text-[#85786E] flex items-center gap-1.5">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                mode === "SUPABASE_CLOUD" ? "bg-emerald-600" : "bg-amber-500"
              }`}
            />
            <span>{mode === "SUPABASE_CLOUD" ? "Cloud Terhubung" : "Demo"}</span>
          </div>
        </header>

        {/* Mobile Compact Photo Strip */}
        <div className="lg:hidden relative h-32 rounded-2xl overflow-hidden mt-5 bg-[#18110D]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/login-hero.jpg"
            alt="Angkringan 6 SKS"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#160F0B]/85 via-[#160F0B]/25 to-transparent flex items-end p-4">
            <p className="font-serif text-lg leading-snug text-[#FAF5EE]">
              Dari cangkir pertama hingga tutup shift,{" "}
              <span className="italic text-[#E4B887]">semuanya tertata.</span>
            </p>
          </div>
        </div>

        {/* Center Sign-In Form */}
        <div className="w-full max-w-[390px] mx-auto my-auto py-8">
          <div>
            <h2 className="text-[26px] font-bold tracking-[-0.02em] text-[#231812]">
              {tab === "REGISTER" ? "Buat Akun Staf" : "Masuk ke Kasir"}
            </h2>
            <p className="text-[13px] text-[#7B6E64] mt-1">
              {tab === "PIN"
                ? "Pilih nama staf lalu masukkan PIN 4–6 digit."
                : tab === "EMAIL"
                  ? "Gunakan email dan password akun yang terdaftar."
                  : "Daftarkan akun baru untuk operasional kedai."}
            </p>
          </div>

          {/* Minimalist Underline Tabs */}
          <div className="flex items-center gap-6 border-b border-[#E9DFD3] mt-6">
            {(
              [
                { id: "PIN", label: "PIN Staf" },
                { id: "EMAIL", label: "Email" },
                { id: "REGISTER", label: "Daftar" },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`relative pb-3 text-[13px] font-semibold transition ${
                    active ? "text-[#231812]" : "text-[#8E8177] hover:text-[#231812]"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute bottom-[-1px] left-0 right-0 h-[2px] bg-[#231812] rounded-full" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Feedback banners */}
          {error && (
            <div className="mt-5 rounded-xl border border-error-red/25 bg-error-tint/70 px-3.5 py-2.5 text-xs font-medium text-error-red">
              {error}
            </div>
          )}
          {info && (
            <div className="mt-5 rounded-xl border border-success-green/25 bg-success-tint/70 px-3.5 py-2.5 text-xs font-medium text-success-green">
              {info}
            </div>
          )}

          {/* TAB 1: PIN STAF */}
          {tab === "PIN" && (
            <form onSubmit={handlePinSubmit} className="mt-6 space-y-5">
              {/* Staff Selector */}
              <div className="grid grid-cols-2 gap-2.5">
                {users.map((u) => {
                  const active = selectedUsername === u.username;
                  return (
                    <button
                      key={u.username}
                      type="button"
                      onClick={() => {
                        setSelectedUsername(u.username);
                        setPin("");
                        setError(null);
                        pinInputRef.current?.focus();
                      }}
                      className={`group flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                        active
                          ? "border-[#231812] bg-white shadow-[0_1px_4px_rgba(35,24,18,0.08)]"
                          : "border-[#E9DFD3] bg-[#F7F2EB]/60 hover:bg-white hover:border-[#D5C7B7]"
                      }`}
                    >
                      <div
                        className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition ${
                          active
                            ? "bg-[#231812] text-[#FAF5EE]"
                            : "bg-[#EAE0D4] text-[#5F4B3E] group-hover:bg-[#E1D4C4]"
                        }`}
                      >
                        {getInitials(u.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[#231812] truncate">
                          {u.name}
                        </div>
                        <div className="text-[11px] text-[#85786E] capitalize">
                          {u.role === "ADMIN" ? "Owner / Admin" : "Kasir"}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 6-Slot PIN Display (supports direct keyboard + keypad) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="pos-pin-input"
                    className="text-xs font-semibold text-[#4B3D34]"
                  >
                    PIN Akses
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setPin(selectedUsername === "admin" ? "123456" : "111111");
                      setError(null);
                    }}
                    className="text-[11px] font-medium text-[#8E653A] hover:text-[#231812] transition"
                  >
                    Isi PIN bawaan
                  </button>
                </div>

                <div
                  onClick={() => pinInputRef.current?.focus()}
                  className="relative cursor-text"
                >
                  <input
                    ref={pinInputRef}
                    id="pos-pin-input"
                    type="password"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={pin}
                    onChange={(e) => {
                      setError(null);
                      setPin(e.target.value.replace(/[^\d]/g, "").slice(0, 6));
                    }}
                    className="sr-only"
                    aria-label="Masukkan PIN 4 sampai 6 digit"
                  />
                  <div className="grid grid-cols-6 gap-2">
                    {[0, 1, 2, 3, 4, 5].map((idx) => {
                      const filled = idx < pin.length;
                      const isCurrent = idx === pin.length;
                      return (
                        <div
                          key={idx}
                          className={`h-12 rounded-xl border flex items-center justify-center transition ${
                            filled
                              ? "border-[#231812] bg-white"
                              : isCurrent
                                ? "border-[#B48451] bg-white ring-2 ring-[#C38A4A]/20"
                                : "border-[#E6DCD0] bg-white/70"
                          }`}
                        >
                          <span
                            className={`h-2.5 w-2.5 rounded-full transition-all duration-150 ${
                              filled ? "bg-[#231812] scale-100" : "bg-transparent scale-50"
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Clean Architectural Keypad */}
              <div className="grid grid-cols-3 gap-2">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handlePinDigit(d)}
                    className="h-12 rounded-xl border border-[#EAE1D6] bg-white text-[17px] font-semibold text-[#231812] hover:bg-[#F5EFE7] hover:border-[#D7C8B7] active:scale-[0.97] transition"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setPin("");
                    setError(null);
                  }}
                  className="h-12 rounded-xl border border-transparent text-xs font-semibold text-[#85786E] hover:bg-[#F3ECE3] hover:text-[#231812] transition"
                >
                  Hapus
                </button>
                <button
                  type="button"
                  onClick={() => handlePinDigit("0")}
                  className="h-12 rounded-xl border border-[#EAE1D6] bg-white text-[17px] font-semibold text-[#231812] hover:bg-[#F5EFE7] hover:border-[#D7C8B7] active:scale-[0.97] transition"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={() => setPin((p) => p.slice(0, -1))}
                  aria-label="Hapus satu digit"
                  className="h-12 rounded-xl border border-transparent flex items-center justify-center text-[#5F4B3E] hover:bg-[#F3ECE3] hover:text-[#231812] transition"
                >
                  <Delete className="h-[18px] w-[18px]" />
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting || pin.length < 4}
                className="w-full h-12 rounded-xl bg-[#231812] text-[#FAF5EE] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#3A271E] active:scale-[0.99] disabled:opacity-45 disabled:pointer-events-none transition"
              >
                <span>{submitting ? "Memverifikasi..." : "Masuk"}</span>
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>

              <p className="text-center text-[11px] text-[#8E8177]">
                Akun bawaan: <span className="font-medium text-[#5A4B40]">admin</span> (123456) ·{" "}
                <span className="font-medium text-[#5A4B40]">kasir</span> (111111)
              </p>
            </form>
          )}

          {/* TAB 2: EMAIL LOGIN */}
          {tab === "EMAIL" && (
            <form onSubmit={handleEmailLogin} className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#4B3D34]">Alamat Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@angkringan6sks.id"
                  className="w-full h-11 rounded-xl border border-[#E4D9CC] bg-white px-3.5 text-sm text-[#231812] placeholder:text-[#A3968B] focus:border-[#231812] focus:outline-none focus:ring-2 focus:ring-[#C38A4A]/20 transition"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#4B3D34]">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    className="w-full h-11 rounded-xl border border-[#E4D9CC] bg-white pl-3.5 pr-11 text-sm text-[#231812] placeholder:text-[#A3968B] focus:border-[#231812] focus:outline-none focus:ring-2 focus:ring-[#C38A4A]/20 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E8177] hover:text-[#231812]"
                    aria-label="Tampilkan atau sembunyikan password"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-xl bg-[#231812] text-[#FAF5EE] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#3A271E] active:scale-[0.99] disabled:opacity-50 transition mt-2"
              >
                <span>{submitting ? "Memproses..." : "Masuk dengan Email"}</span>
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
          )}

          {/* TAB 3: REGISTER */}
          {tab === "REGISTER" && (
            <form onSubmit={handleRegister} className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#4B3D34]">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Contoh: Syahrul"
                  className="w-full h-11 rounded-xl border border-[#E4D9CC] bg-white px-3.5 text-sm text-[#231812] placeholder:text-[#A3968B] focus:border-[#231812] focus:outline-none focus:ring-2 focus:ring-[#C38A4A]/20 transition"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#4B3D34]">Alamat Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full h-11 rounded-xl border border-[#E4D9CC] bg-white px-3.5 text-sm text-[#231812] placeholder:text-[#A3968B] focus:border-[#231812] focus:outline-none focus:ring-2 focus:ring-[#C38A4A]/20 transition"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#4B3D34]">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full h-11 rounded-xl border border-[#E4D9CC] bg-white pl-3.5 pr-11 text-sm text-[#231812] placeholder:text-[#A3968B] focus:border-[#231812] focus:outline-none focus:ring-2 focus:ring-[#C38A4A]/20 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E8177] hover:text-[#231812]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#4B3D34]">Peran Operasional</label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: "KASIR", label: "Kasir" },
                      { id: "ADMIN", label: "Admin / Owner" },
                    ] as const
                  ).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRegRole(r.id)}
                      className={`h-10 rounded-xl border text-xs font-semibold transition ${
                        regRole === r.id
                          ? "border-[#231812] bg-[#231812] text-[#FAF5EE]"
                          : "border-[#E4D9CC] bg-white text-[#6C5F55] hover:border-[#C7B8A6]"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-xl bg-[#231812] text-[#FAF5EE] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#3A271E] active:scale-[0.99] disabled:opacity-50 transition mt-2"
              >
                <span>{submitting ? "Mendaftarkan..." : "Daftar Akun"}</span>
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
          )}
        </div>

        {/* Quiet Footer */}
        <footer className="pt-4 border-t border-[#ECE3D8] flex items-center justify-between text-[11px] text-[#8E8177]">
          <span>© {new Date().getFullYear()} {settings.business_name}</span>
          <span>Dilindungi autentikasi &amp; audit akses</span>
        </footer>
      </section>
    </div>
  );
}
