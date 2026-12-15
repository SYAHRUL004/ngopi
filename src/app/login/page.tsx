"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Cloud,
  Database,
  Delete,
  KeyRound,
  Lock,
  Mail,
  Radio,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { usePos } from "@/context/PosContext";
import { AngkringanLogoMark } from "@/components/BrandLogo";
import {
  loginWithPin,
  loginWithSupabaseEmail,
  registerSupabaseEmail,
} from "@/lib/pos-service";
import { UserRole } from "@/lib/types";

export default function LoginPage() {
  const router = useRouter();
  const { currentUser, users, mode, settings, setSessionUser, refreshData, showToast } = usePos();

  const [tab, setTab] = useState<"PIN" | "EMAIL" | "REGISTER">("PIN");
  const [selectedUsername, setSelectedUsername] = useState("admin");
  const [pin, setPin] = useState("");
  const [email, setEmail] = useState("admin@angkringan6sks.id");
  const [password, setPassword] = useState("");
  const [regName, setRegName] = useState("");
  const [regRole, setRegRole] = useState<UserRole>("KASIR");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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

  const handlePinDigit = (d: string) => {
    if (pin.length >= 6) return;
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
      return;
    }
    setSessionUser(res.user);
    await refreshData();
    showToast(`Selamat datang, ${res.user.name}!`);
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
    showToast(`Login Cloud Auth berhasil sebagai ${res.user.name}`);
    router.replace("/kasir");
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !email.trim() || password.length < 6) {
      setError("Nama, email valid, dan password minimal 6 karakter wajib diisi.");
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

  return (
    <div className="min-h-screen bg-warm-cream flex items-center justify-center p-4 lg:p-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden border border-soft-border bg-white shadow-rustic-lg">
        {/* Left: Brand & Cloud Architecture Highlight */}
        <div className="lg:col-span-5 bg-dark-coffee text-warm-cream p-7 lg:p-9 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-caramel/15 blur-2xl pointer-events-none" />
          <div className="absolute -left-16 -bottom-16 h-56 w-56 rounded-full bg-coffee-brown/40 blur-2xl pointer-events-none" />

          <div className="relative space-y-6">
            <div className="flex items-center gap-3">
              <AngkringanLogoMark size={52} darkContainer={false} />
              <div>
                <h1 className="text-xl font-extrabold tracking-wide text-white">
                  {settings.business_name}
                </h1>
                <p className="text-xs text-caramel font-semibold uppercase tracking-widest">
                  Cloud POS · Web Platform
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-extrabold leading-snug text-white">
                Kasir Digital & Manajemen Kedai Berbasis Cloud Computing
              </h2>
              <p className="text-xs leading-relaxed text-warm-sand/80">
                Terintegrasi langsung dengan <strong>Vercel Serverless</strong> &amp;{" "}
                <strong>Supabase Cloud</strong> (PostgreSQL, Auth + RBAC/RLS, Object Storage CDN,
                dan Realtime Data Streaming).
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              {[
                { icon: ShieldCheck, title: "Cloud Security", sub: "Auth JWT & RBAC" },
                { icon: Database, title: "Cloud Storage", sub: "Postgres + Bucket" },
                { icon: Radio, title: "Data Streaming", sub: "Supabase Realtime" },
                { icon: Cloud, title: "Virtualization", sub: "Vercel & Docker" },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-2xl bg-white/10 border border-white/10 p-3 space-y-1"
                  >
                    <Icon className="h-4 w-4 text-caramel" />
                    <div className="text-xs font-bold text-white">{feat.title}</div>
                    <div className="text-[11px] text-warm-sand/70">{feat.sub}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative pt-6 mt-6 border-t border-white/15 flex items-center justify-between text-xs">
            <span className="text-warm-sand/70">Status Cloud:</span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold ${
                mode === "SUPABASE_CLOUD"
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                  : "bg-amber-500/20 text-amber-200 border border-amber-400/30"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  mode === "SUPABASE_CLOUD" ? "bg-emerald-400 animate-pulse" : "bg-amber-300"
                }`}
              />
              {mode === "SUPABASE_CLOUD" ? "Supabase Connected" : "Demo Sandbox Ready"}
            </span>
          </div>
        </div>

        {/* Right: Dual Auth Form */}
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto space-y-5">
            <div className="flex rounded-2xl bg-warm-cream p-1 border border-soft-border text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setTab("PIN");
                  setError(null);
                }}
                className={`flex-1 py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition ${
                  tab === "PIN" ? "bg-dark-coffee text-warm-cream shadow-sm" : "text-muted-gray"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                PIN Kasir
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("EMAIL");
                  setError(null);
                }}
                className={`flex-1 py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition ${
                  tab === "EMAIL" ? "bg-dark-coffee text-warm-cream shadow-sm" : "text-muted-gray"
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                Cloud Auth
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("REGISTER");
                  setError(null);
                }}
                className={`flex-1 py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition ${
                  tab === "REGISTER" ? "bg-dark-coffee text-warm-cream shadow-sm" : "text-muted-gray"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Daftar
              </button>
            </div>

            {error && (
              <div className="rounded-xl bg-error-tint border border-error-red/30 px-4 py-3 text-xs font-semibold text-error-red">
                {error}
              </div>
            )}
            {info && (
              <div className="rounded-xl bg-success-tint border border-success-green/30 px-4 py-3 text-xs font-semibold text-success-green">
                {info}
              </div>
            )}

            {tab === "PIN" && (
              <form onSubmit={handlePinSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-muted-gray uppercase tracking-wider">
                    Pilih Akun Operasional
                  </label>
                  <div className="grid grid-cols-2 gap-2.5 mt-2">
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
                          }}
                          className={`rounded-2xl border p-3 text-left transition ${
                            active
                              ? "border-dark-coffee bg-caramel-tint/60 ring-2 ring-caramel/30"
                              : "border-soft-border bg-white hover:bg-warm-cream"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-dark-coffee truncate">
                              {u.name}
                            </span>
                            <UserCheck
                              className={`h-4 w-4 ${active ? "text-coffee-brown" : "text-soft-border"}`}
                            />
                          </div>
                          <div className="text-[11px] text-muted-gray mt-0.5">
                            @{u.username} · <span className="font-bold">{u.role}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* PIN Dots */}
                <div className="rounded-2xl bg-warm-cream border border-soft-border p-4 text-center space-y-2">
                  <div className="text-[11px] font-semibold text-muted-gray">
                    Masukkan PIN 4–6 Digit (Proteksi Lockout 5×)
                  </div>
                  <div className="flex items-center justify-center gap-3 py-1">
                    {[0, 1, 2, 3, 4, 5].map((idx) => (
                      <div
                        key={idx}
                        className={`h-3.5 w-3.5 rounded-full border-2 transition ${
                          idx < pin.length
                            ? "bg-dark-coffee border-dark-coffee scale-110"
                            : "bg-white border-soft-border"
                        }`}
                      />
                    ))}
                  </div>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
                    placeholder="Ketik PIN atau tekan keypad"
                    className="w-full text-center bg-transparent text-xs text-muted-gray focus:outline-none"
                  />
                </div>

                {/* Keypad */}
                <div className="grid grid-cols-3 gap-2">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handlePinDigit(d)}
                      className="h-12 rounded-xl border border-soft-border bg-white text-lg font-extrabold text-dark-coffee hover:bg-warm-sand/70 active:scale-95 transition"
                    >
                      {d}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPin("")}
                    className="h-12 rounded-xl border border-soft-border bg-warm-cream text-xs font-bold text-muted-gray hover:bg-warm-sand"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePinDigit("0")}
                    className="h-12 rounded-xl border border-soft-border bg-white text-lg font-extrabold text-dark-coffee hover:bg-warm-sand/70 active:scale-95 transition"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={() => setPin((p) => p.slice(0, -1))}
                    className="h-12 rounded-xl border border-soft-border bg-warm-cream flex items-center justify-center text-coffee-brown hover:bg-warm-sand"
                  >
                    <Delete className="h-5 w-5" />
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting || pin.length < 4}
                  className="rustic-btn-primary w-full py-3 text-sm"
                >
                  <Lock className="h-4 w-4" />
                  {submitting ? "Memverifikasi..." : "Masuk ke Kasir POS"}
                </button>

                <div className="rounded-xl bg-caramel-tint/60 border border-caramel/25 px-3.5 py-2.5 text-[11px] text-coffee-brown flex flex-wrap items-center justify-between gap-2">
                  <span>
                    PIN Bawaan: <strong>admin</strong> (<code>123456</code>) ·{" "}
                    <strong>kasir</strong> (<code>111111</code>)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPin(selectedUsername === "admin" ? "123456" : "111111");
                    }}
                    className="underline font-bold hover:text-dark-coffee"
                  >
                    Isi PIN Demo
                  </button>
                </div>
              </form>
            )}

            {tab === "EMAIL" && (
              <form onSubmit={handleEmailLogin} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-dark-coffee">Email Supabase Auth</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@angkringan6sks.id"
                    className="rustic-input"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-dark-coffee">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password akun cloud"
                    className="rustic-input"
                  />
                </div>
                <button type="submit" disabled={submitting} className="rustic-btn-primary w-full py-3">
                  <ShieldCheck className="h-4 w-4" />
                  {submitting ? "Mengautentikasi JWT..." : "Login dengan Supabase Auth"}
                </button>
                <p className="text-[11px] text-muted-gray text-center">
                  Menggunakan autentikasi cloud JWT + Row Level Security (RLS) dari Supabase.
                </p>
              </form>
            )}

            {tab === "REGISTER" && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-dark-coffee">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Contoh: Syahrul Owner"
                    className="rustic-input"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-dark-coffee">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email@domain.com"
                    className="rustic-input"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-dark-coffee">Password (min. 6 karakter)</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="rustic-input"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-dark-coffee">Hak Akses (RBAC)</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["ADMIN", "KASIR"] as UserRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRegRole(r)}
                        className={`rounded-xl border py-2 text-xs font-bold transition ${
                          regRole === r
                            ? "border-dark-coffee bg-dark-coffee text-warm-cream"
                            : "border-soft-border bg-white text-muted-gray"
                        }`}
                      >
                        {r === "ADMIN" ? "Admin / Owner" : "Kasir"}
                      </button>
                    ))}
                  </div>
                </div>
                <button type="submit" disabled={submitting} className="rustic-btn-caramel w-full py-3">
                  <UserPlus className="h-4 w-4" />
                  {submitting ? "Mendaftarkan Akun..." : "Daftar Akun Cloud Baru"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
