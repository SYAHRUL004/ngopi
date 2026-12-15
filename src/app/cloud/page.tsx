"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Box,
  CheckCircle2,
  Cloud,
  Cpu,
  Database,
  ExternalLink,
  HardDrive,
  Layers,
  Lock,
  Play,
  Radio,
  RefreshCw,
  Server,
  ShieldCheck,
  Trash2,
  Upload,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { usePos } from "@/context/PosContext";
import { MapReduceJobType, runCloudMapReduce } from "@/lib/mapreduce";
import { formatBytes, formatDateTimeID, formatRupiah, formatTimeID } from "@/lib/money";
import {
  deleteCloudStorageFile,
  listCloudStorageFiles,
  logAuditEvent,
  uploadToCloudStorage,
} from "@/lib/pos-service";
import { StorageFileItem } from "@/lib/types";

interface HealthResponse {
  status: string;
  timestamp: string;
  totalResponseMs: number;
  cloud: {
    provider: string;
    runtimePlatform: string;
    region: string;
    deploymentUrl: string;
    nodeVersion: string;
    platform: string;
    arch: string;
  };
  supabase: {
    configured: boolean;
    dbConnected: boolean;
    dbLatencyMs: number | null;
    dbError: string | null;
    hasServiceRoleKey: boolean;
  };
}

interface MetricsResponse {
  timestamp: string;
  virtualization: {
    environment: string;
    nodeVersion: string;
    osPlatform: string;
    arch: string;
    cpuCores: number;
    uptimeSeconds: number;
    region: string;
    memory: {
      rssBytes: number;
      heapUsedBytes: number;
      heapTotalBytes: number;
      systemFreeBytes: number;
      systemTotalBytes: number;
    };
  };
  database: {
    connected: boolean;
    configured: boolean;
    latencyMs: number | null;
    tableStats: Record<string, number | string> | null;
  };
  storage: {
    bucket: string;
    connected: boolean;
    fileCount: number;
    usedBytes: number;
    quotaBytes: number;
  };
  envChecklist: Record<string, boolean>;
}

export default function CloudControlPage() {
  const {
    currentUser,
    mode,
    realtimeStatus,
    orders,
    products,
    users,
    categories,
    shifts,
    auditLogs,
    streamEvents,
    pushStreamEvent,
    refreshData,
    showToast,
  } = usePos();

  const [tab, setTab] = useState<
    "ARCHITECTURE" | "STORAGE" | "SECURITY" | "STREAMING" | "MAPREDUCE"
  >("ARCHITECTURE");

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [virtualView, setVirtualView] = useState<Record<string, unknown> | null>(null);
  const [storageFiles, setStorageFiles] = useState<StorageFileItem[]>([]);
  const [storageTotalBytes, setStorageTotalBytes] = useState(0);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [uploadingDemo, setUploadingDemo] = useState(false);

  // MapReduce Lab State
  const [mrJob, setMrJob] = useState<MapReduceJobType>("REVENUE_BY_CATEGORY");
  const [mrWorkers, setMrWorkers] = useState<number>(4);
  const [mrRunCount, setMrRunCount] = useState(1);

  const loadCloudTelemetry = useCallback(async () => {
    setLoadingCloud(true);
    try {
      const [hRes, mRes, vRes, filesRes] = await Promise.all([
        fetch("/api/cloud/health", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/cloud/metrics", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/cloud/virtual-view", { cache: "no-store" }).then((r) => r.json()),
        listCloudStorageFiles(),
      ]);
      setHealth(hRes as HealthResponse);
      setMetrics(mRes as MetricsResponse);
      setVirtualView(vRes as Record<string, unknown>);
      setStorageFiles(filesRes.files);
      setStorageTotalBytes(filesRes.totalBytes);
    } catch (e) {
      console.error("Failed loading cloud telemetry", e);
    } finally {
      setLoadingCloud(false);
    }
  }, []);

  useEffect(() => {
    loadCloudTelemetry();
  }, [loadCloudTelemetry]);

  const mapReduceResult = useMemo(
    () => runCloudMapReduce(orders, mrJob, mrWorkers),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orders, mrJob, mrWorkers, mrRunCount]
  );

  const handleTestStreamEvent = async () => {
    const actor = currentUser?.name ?? "Demo User";
    const role = currentUser?.role ?? "ADMIN";
    const stamp = new Date().toLocaleTimeString("id-ID");
    await logAuditEvent(
      actor,
      role,
      "STREAM_PING_DEMO",
      "realtime_channel",
      `Uji live data streaming pada ${stamp} dari Cloud Control Center`,
      "INFO"
    );
    pushStreamEvent({
      channel: "angkringan6sks-realtime-stream",
      table: "security_audit_logs",
      eventType: "INSERT",
      summary: `Live Stream Ping dari ${actor} (${stamp})`,
      payload: { actor, role, latencyMs: health?.supabase.dbLatencyMs ?? 12 },
      source: mode === "SUPABASE_CLOUD" ? "SUPABASE_REALTIME" : "LOCAL_SIMULATION",
    });
    await refreshData();
    showToast("Event stream dikirim! Perhatikan log streaming di bawah.");
  };

  const handleUploadDemoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDemo(true);
    const res = await uploadToCloudStorage(file, "demo");
    setUploadingDemo(false);
    if (!res.ok) return showToast(res.error, "error");
    showToast(`File ${file.name} berhasil disimpan di Cloud Object Storage!`);
    await loadCloudTelemetry();
  };

  const quotaBytes = 100 * 1024 * 1024;
  const usedPct = Math.min(100, Math.max(1, (storageTotalBytes / quotaBytes) * 100));

  return (
    <AppShell>
      <div className="space-y-5">
        {/* Hero Banner */}
        <div className="rounded-3xl bg-dark-coffee text-warm-cream p-6 lg:p-7 border border-coffee-brown shadow-rustic-lg relative overflow-hidden">
          <div className="absolute -right-12 -top-12 h-52 w-52 rounded-full bg-caramel/20 blur-3xl pointer-events-none" />
          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 rounded-full bg-caramel/20 border border-caramel/40 px-3 py-1 text-[11px] font-bold text-caramel">
                <Cloud className="h-3.5 w-3.5" />
                CLOUD COMPUTING FINAL PROJECT · CONTROL CENTER
              </div>
              <h1 className="text-2xl lg:text-3xl font-extrabold text-white">
                Arsitektur, Keamanan, Storage &amp; Demo Layanan Cloud
              </h1>
              <p className="text-xs text-warm-sand/80 max-w-2xl">
                Panel pembuktian langsung implementasi Cloud Architecture, Cloud Security (Auth + RBAC/RLS),
                Distributed Object Storage, Virtualization (Vercel MicroVM &amp; Docker Container),
                Resource Management, Realtime Data Streaming, MapReduce, dan Data Virtualization.
              </p>
            </div>

            <button
              onClick={loadCloudTelemetry}
              disabled={loadingCloud}
              className="rustic-btn-caramel text-xs shrink-0 self-start lg:self-center"
            >
              <RefreshCw className={`h-4 w-4 ${loadingCloud ? "animate-spin" : ""}`} />
              Ping &amp; Refresh Telemetry
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "ARCHITECTURE", label: "01. Arsitektur & Virtualisasi", icon: Server },
              { id: "STORAGE", label: "02. Cloud Storage & Resource", icon: HardDrive },
              { id: "SECURITY", label: "03. Cloud Security & Audit", icon: ShieldCheck },
              { id: "STREAMING", label: "04. Demo Data Streaming", icon: Radio },
              { id: "MAPREDUCE", label: "05. Demo MapReduce & Virtualization", icon: Cpu },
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

        {/* TAB 1: ARCHITECTURE & VIRTUALIZATION */}
        {tab === "ARCHITECTURE" && (
          <div className="space-y-5">
            {/* Visual Architecture Flow */}
            <div className="rustic-card p-6 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="font-extrabold text-base text-dark-coffee flex items-center gap-2">
                  <Layers className="h-5 w-5 text-caramel" />
                  Diagram Alur Cloud Architecture (End-to-End)
                </h2>
                <span className="rounded-full bg-success-tint text-success-green px-3 py-1 text-xs font-bold">
                  HTTPS / TLS 1.3 · Zero Localhost Dependency
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                {[
                  {
                    step: "LAYER 1 · CLIENT",
                    title: "Browser Web POS",
                    desc: "Desktop, Tablet & Mobile SPA (Next.js App Router + React 19 + Tailwind CSS).",
                    badge: "Responsive UI",
                  },
                  {
                    step: "LAYER 2 · EDGE & COMPUTE",
                    title: "Vercel Serverless / Docker",
                    desc: "Global Edge CDN, Next.js API Routes (/api/cloud/*), dan Container Dockerfile siap Azure.",
                    badge: health?.cloud.region ?? "Edge Network",
                  },
                  {
                    step: "LAYER 3 · SECURITY & API",
                    title: "Supabase Auth + RLS",
                    desc: "Autentikasi JWT + PIN Hashing SHA-256 + RBAC (Admin/Kasir) + Audit Log.",
                    badge: "Zero Trust RLS",
                  },
                  {
                    step: "LAYER 4 · DATA & STREAM",
                    title: "Supabase Cloud Platform",
                    desc: "Managed PostgreSQL (18 tabel), Distributed Object Storage (pos-media), & Realtime WebSocket.",
                    badge: mode === "SUPABASE_CLOUD" ? "Connected Live" : "Sandbox Mode",
                  },
                ].map((layer, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-soft-border bg-warm-cream/60 p-4 flex flex-col justify-between gap-3 relative"
                  >
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-extrabold text-caramel tracking-wider">
                        {layer.step}
                      </div>
                      <div className="font-extrabold text-sm text-dark-coffee">{layer.title}</div>
                      <p className="text-[11px] text-muted-gray leading-relaxed">{layer.desc}</p>
                    </div>
                    <span className="inline-flex w-fit rounded-full bg-dark-coffee text-warm-cream px-2.5 py-0.5 text-[10px] font-bold">
                      {layer.badge}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Runtime & Virtualization Telemetry */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rustic-card p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-sm text-dark-coffee flex items-center gap-2">
                    <Box className="h-4 w-4 text-caramel" />
                    Virtualization &amp; Container Runtime Live
                  </h3>
                  <span className="font-mono text-[11px] text-success-green font-bold">
                    {health ? `${health.totalResponseMs} ms` : "..."}
                  </span>
                </div>
                <div className="divide-y divide-soft-border">
                  {[
                    ["Virtualization Engine", metrics?.virtualization.environment ?? "Loading..."],
                    ["Cloud Provider", health?.cloud.provider ?? "Vercel + Supabase"],
                    ["Deployment Region", metrics?.virtualization.region ?? "-"],
                    ["Node.js / OS", `${metrics?.virtualization.nodeVersion ?? "-"} · ${metrics?.virtualization.osPlatform ?? "-"}`],
                    ["CPU / Arch", `${metrics?.virtualization.cpuCores ?? "-"} vCPU · ${metrics?.virtualization.arch ?? "-"}`],
                    ["Heap Memory Used", metrics ? `${formatBytes(metrics.virtualization.memory.heapUsedBytes)} / ${formatBytes(metrics.virtualization.memory.heapTotalBytes)}` : "-"],
                    ["RSS Process Memory", metrics ? formatBytes(metrics.virtualization.memory.rssBytes) : "-"],
                    ["Container Uptime", metrics ? `${metrics.virtualization.uptimeSeconds} detik` : "-"],
                  ].map(([k, v]) => (
                    <div key={k} className="py-2 flex items-center justify-between gap-3">
                      <span className="text-muted-gray">{k}</span>
                      <span className="font-mono font-bold text-dark-coffee text-right">{v}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rustic-card p-5 space-y-3 text-xs">
                <h3 className="font-extrabold text-sm text-dark-coffee flex items-center gap-2">
                  <Activity className="h-4 w-4 text-caramel" />
                  Multi-Cloud Readiness (Vercel · Supabase · Docker · Azure)
                </h3>
                <p className="text-muted-gray leading-relaxed">
                  Repository ini menyertakan <strong>Dockerfile multi-stage (Alpine Node 22)</strong>{" "}
                  dan <strong>docker-compose.yml</strong> sehingga website yang sama dapat dijalankan
                  baik di <strong>Vercel Serverless</strong> maupun sebagai{" "}
                  <strong>Container di Microsoft Azure Container Apps / App Service</strong>.
                </p>

                <div className="space-y-2 pt-1">
                  {[
                    {
                      label: "NEXT_PUBLIC_SUPABASE_URL",
                      ok: Boolean(metrics?.envChecklist.NEXT_PUBLIC_SUPABASE_URL),
                    },
                    {
                      label: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
                      ok: Boolean(metrics?.envChecklist.NEXT_PUBLIC_SUPABASE_ANON_KEY),
                    },
                    {
                      label: "Supabase PostgreSQL Ping",
                      ok: Boolean(health?.supabase.dbConnected),
                      extra:
                        health?.supabase.dbLatencyMs !== null && health?.supabase.dbLatencyMs !== undefined
                          ? `${health.supabase.dbLatencyMs} ms`
                          : "Sandbox",
                    },
                    {
                      label: "Dockerfile & docker-compose.yml (Containerization)",
                      ok: true,
                      extra: "Tersedia di Repo",
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-soft-border bg-warm-cream/40 px-3.5 py-2.5 flex items-center justify-between"
                    >
                      <span className="font-mono text-[11px] font-bold text-dark-coffee">
                        {item.label}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          item.ok
                            ? "bg-success-tint text-success-green"
                            : "bg-warning-tint text-warning-amber"
                        }`}
                      >
                        {item.extra ? item.extra : item.ok ? "READY" : "BELUM DIISI"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CLOUD STORAGE & RESOURCE MANAGEMENT */}
        {tab === "STORAGE" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 rustic-card p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-sm text-dark-coffee flex items-center gap-2">
                  <Database className="h-4 w-4 text-caramel" />
                  Cloud Database Resource Monitor
                </h2>
                <span className="rounded-full bg-caramel-tint text-coffee-brown px-2.5 py-0.5 font-bold text-[10px]">
                  PostgreSQL 15
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {[
                  ["Produk", metrics?.database.tableStats?.products ?? products.length],
                  ["Kategori", metrics?.database.tableStats?.categories ?? categories.length],
                  ["Transaksi", metrics?.database.tableStats?.orders ?? orders.length],
                  ["Akun POS", metrics?.database.tableStats?.users ?? users.length],
                  ["Shift Kasir", metrics?.database.tableStats?.shifts ?? shifts.length],
                  ["Audit Logs", metrics?.database.tableStats?.audit_logs ?? auditLogs.length],
                ].map(([label, val]) => (
                  <div key={String(label)} className="rounded-xl bg-warm-cream p-3">
                    <div className="text-muted-gray">{label}</div>
                    <div className="text-lg font-extrabold text-dark-coffee">{String(val)}</div>
                  </div>
                ))}
              </div>

              {metrics?.database.tableStats?.db_size_bytes && (
                <div className="rounded-xl border border-soft-border p-3 flex items-center justify-between">
                  <span className="text-muted-gray">Ukuran Database Cloud</span>
                  <span className="font-mono font-extrabold text-dark-coffee">
                    {formatBytes(Number(metrics.database.tableStats.db_size_bytes))}
                  </span>
                </div>
              )}

              {/* Storage Quota Bar */}
              <div className="space-y-1.5 pt-2 border-t border-soft-border">
                <div className="flex items-center justify-between font-bold">
                  <span>Kuota Object Storage (pos-media)</span>
                  <span className="text-coffee-brown">
                    {formatBytes(storageTotalBytes)} / 100 MB
                  </span>
                </div>
                <div className="h-3 rounded-full bg-warm-sand overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-coffee-brown to-caramel"
                    style={{ width: `${usedPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 rustic-card p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-extrabold text-sm text-dark-coffee flex items-center gap-2">
                    <HardDrive className="h-4 w-4 text-caramel" />
                    Distributed Object Storage Explorer (Supabase Storage)
                  </h2>
                  <p className="text-[11px] text-muted-gray">
                    Bucket: <code className="font-mono">pos-media</code> (CDN Public URL untuk gambar menu &amp; QRIS)
                  </p>
                </div>

                <label className="rustic-btn-primary text-xs py-2 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingDemo ? "Mengunggah..." : "Uji Upload File"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadDemoFile}
                    className="hidden"
                  />
                </label>
              </div>

              {storageFiles.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-soft-border p-8 text-center text-muted-gray">
                  Belum ada file di bucket <code className="font-mono">pos-media</code>. Klik{" "}
                  <strong>Uji Upload File</strong> atau unggah foto di halaman Produk.
                </div>
              ) : (
                <div className="space-y-2 max-h-[380px] overflow-y-auto">
                  {storageFiles.map((f) => (
                    <div
                      key={f.name}
                      className="rounded-xl border border-soft-border bg-warm-cream/40 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={f.publicUrl}
                          alt={f.name}
                          className="h-11 w-11 rounded-lg object-cover border border-soft-border bg-white shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-mono font-bold text-dark-coffee truncate">
                            {f.name}
                          </div>
                          <div className="text-[11px] text-muted-gray">
                            {formatBytes(f.size)} · {f.mimeType}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={f.publicUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="h-8 w-8 rounded-lg border border-soft-border bg-white flex items-center justify-center text-coffee-brown hover:bg-warm-sand"
                          title="Buka CDN URL"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        {mode === "SUPABASE_CLOUD" && (
                          <button
                            onClick={async () => {
                              await deleteCloudStorageFile(f.name);
                              await loadCloudTelemetry();
                              showToast("File dihapus dari Cloud Storage.", "info");
                            }}
                            className="h-8 w-8 rounded-lg border border-error-red/30 bg-error-tint flex items-center justify-center text-error-red"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: CLOUD SECURITY & AUDIT */}
        {tab === "SECURITY" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
            <div className="lg:col-span-6 rustic-card p-5 space-y-4">
              <h2 className="font-extrabold text-sm text-dark-coffee flex items-center gap-2">
                <Lock className="h-4 w-4 text-caramel" />
                Matriks Hak Akses (RBAC) &amp; Row Level Security (RLS)
              </h2>

              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-soft-border text-muted-gray">
                    <th className="py-2">Modul / Fitur</th>
                    <th className="py-2 text-center">ADMIN</th>
                    <th className="py-2 text-center">KASIR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-soft-border">
                  {[
                    ["Kasir POS, Checkout & Cetak Struk", true, true],
                    ["Kelola Antrean & Status Pesanan", true, true],
                    ["Buka / Tutup Shift & Kas Harian", true, true],
                    ["Lihat Laporan Transaksi Sendiri", true, true],
                    ["CRUD Produk, Harga, Stok & Promo", true, false],
                    ["Upload Media QRIS & Profil Usaha", true, false],
                    ["Manajemen Akun Pengguna & Reset PIN", true, false],
                  ].map(([feat, adm, kas]) => (
                    <tr key={String(feat)}>
                      <td className="py-2 font-semibold text-dark-coffee">{String(feat)}</td>
                      <td className="py-2 text-center font-bold text-success-green">
                        {adm ? "✓ Penuh" : "—"}
                      </td>
                      <td
                        className={`py-2 text-center font-bold ${
                          kas ? "text-success-green" : "text-error-red"
                        }`}
                      >
                        {kas ? "✓ Izinkan" : "✕ Diblokir"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="rounded-2xl bg-warm-cream border border-soft-border p-3.5 space-y-1.5">
                <div className="font-extrabold text-dark-coffee flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-success-green" />
                  Lapisan Keamanan Aktif
                </div>
                <ul className="list-disc list-inside text-[11px] text-muted-gray space-y-1">
                  <li>
                    <strong>Password / PIN Hashing:</strong> SHA-256 + random 16-byte salt di PostgreSQL (<code className="font-mono">pgcrypto</code>), tidak pernah plaintext.
                  </li>
                  <li>
                    <strong>Brute-force Lockout:</strong> Penguncian otomatis 3 menit setelah 5× salah PIN.
                  </li>
                  <li>
                    <strong>PostgreSQL RLS:</strong> Kolom <code className="font-mono">pin_hash</code> &amp; <code className="font-mono">pin_salt</code> terisolasi penuh di balik RPC <code className="font-mono">SECURITY DEFINER</code>.
                  </li>
                  <li>
                    <strong>HTTP Security Headers:</strong> X-Frame-Options, X-Content-Type-Options, Referrer-Policy, dan TLS 1.3 via Vercel Edge.
                  </li>
                </ul>
              </div>
            </div>

            <div className="lg:col-span-6 rustic-card p-5 space-y-3">
              <h2 className="font-extrabold text-sm text-dark-coffee flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-caramel" />
                Cloud Security Audit Trail (Real-Time)
              </h2>
              <div className="space-y-2 max-h-[430px] overflow-y-auto pr-1">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-soft-border bg-warm-cream/40 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-extrabold text-dark-coffee">{log.action}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          log.severity === "WARN"
                            ? "bg-warning-tint text-warning-amber"
                            : log.severity === "CRITICAL"
                              ? "bg-error-tint text-error-red"
                              : "bg-info-tint text-info-blue"
                        }`}
                      >
                        {log.severity}
                      </span>
                    </div>
                    <p className="text-[11px] text-coffee-brown">{log.details}</p>
                    <div className="text-[10px] text-muted-gray flex items-center justify-between">
                      <span>
                        Actor: <strong>{log.actor_name}</strong> ({log.actor_role}) · Resource:{" "}
                        <code>{log.resource}</code>
                      </span>
                      <span>{formatDateTimeID(log.created_at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: LIVE DATA STREAMING */}
        {tab === "STREAMING" && (
          <div className="rustic-card p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-extrabold text-base text-dark-coffee flex items-center gap-2">
                  <Radio
                    className={`h-5 w-5 ${
                      realtimeStatus === "CONNECTED" ? "text-success-green animate-pulse" : "text-caramel"
                    }`}
                  />
                  Demo Materi Kuliah: Cloud Data Streaming (Supabase Realtime WebSocket)
                </h2>
                <p className="text-muted-gray mt-0.5">
                  Buka halaman <strong>Kasir</strong> di tab browser lain dan buat transaksi — event Postgres{" "}
                  <code className="font-mono">INSERT / UPDATE</code> mengalir otomatis ke console ini tanpa refresh!
                </p>
              </div>
              <button onClick={handleTestStreamEvent} className="rustic-btn-primary text-xs">
                <Zap className="h-4 w-4 text-caramel" />
                Kirim Event Stream Uji Coba
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-warm-cream p-3">
                <div className="text-muted-gray">Status Channel WebSocket</div>
                <div className="font-extrabold text-sm text-dark-coffee mt-0.5">
                  {realtimeStatus === "CONNECTED" ? "SUBSCRIBED (Live)" : "Simulasi Lokal"}
                </div>
              </div>
              <div className="rounded-xl bg-warm-cream p-3">
                <div className="text-muted-gray">Tabel yang Di-stream</div>
                <div className="font-mono font-bold text-coffee-brown mt-0.5">
                  orders · inventory · audit_logs
                </div>
              </div>
              <div className="rounded-xl bg-warm-cream p-3">
                <div className="text-muted-gray">Event Diterima Sesi Ini</div>
                <div className="font-extrabold text-sm text-dark-coffee mt-0.5">
                  {streamEvents.length} events
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#1C1613] text-warm-cream p-4 font-mono text-[11px] space-y-2 max-h-[380px] overflow-y-auto">
              {streamEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="border-b border-white/10 pb-2 last:border-none flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                >
                  <div>
                    <span className="text-caramel font-bold">[{formatTimeID(ev.timestamp)}]</span>{" "}
                    <span className="text-emerald-400 font-bold">{ev.eventType}</span>{" "}
                    <span className="text-sky-300">public.{ev.table}</span> — {ev.summary}
                  </div>
                  <span className="text-[10px] text-warm-sand/60 shrink-0">{ev.source}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: MAPREDUCE & DATA VIRTUALIZATION */}
        {tab === "MAPREDUCE" && (
          <div className="space-y-5 text-xs">
            <div className="rustic-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-extrabold text-base text-dark-coffee flex items-center gap-2">
                    <Cpu className="h-5 w-5 text-caramel" />
                    Demo Materi Kuliah: Cloud MapReduce Big Data Pipeline
                  </h2>
                  <p className="text-muted-gray mt-0.5">
                    Menjalankan tahap <strong>Split → Map (N Workers) → Shuffle &amp; Hash Partition → Reduce</strong>{" "}
                    langsung pada dataset transaksi cloud Angkringan 6 SKS.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={mrJob}
                    onChange={(e) => setMrJob(e.target.value as MapReduceJobType)}
                    className="rustic-input py-2 text-xs w-auto"
                  >
                    <option value="REVENUE_BY_CATEGORY">Job 1: Omzet per Kategori</option>
                    <option value="TOP_PRODUCTS">Job 2: Produk Terlaris</option>
                    <option value="PEAK_HOURS">Job 3: Jam Sibuk (Peak Hours)</option>
                    <option value="PAYMENT_MIX">Job 4: Distribusi Pembayaran</option>
                  </select>
                  <select
                    value={mrWorkers}
                    onChange={(e) => setMrWorkers(Number(e.target.value))}
                    className="rustic-input py-2 text-xs w-auto"
                  >
                    <option value={2}>2 Worker Shards</option>
                    <option value={4}>4 Worker Shards</option>
                    <option value={8}>8 Worker Shards</option>
                  </select>
                  <button
                    onClick={() => setMrRunCount((c) => c + 1)}
                    className="rustic-btn-primary text-xs py-2"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Jalankan
                  </button>
                </div>
              </div>

              {/* Execution Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-warm-cream p-3">
                  <div className="text-muted-gray">Input Dataset</div>
                  <div className="font-extrabold text-sm text-dark-coffee">
                    {mapReduceResult.inputOrderCount} order ({mapReduceResult.inputRecordCount} rec)
                  </div>
                </div>
                <div className="rounded-xl bg-warm-cream p-3">
                  <div className="text-muted-gray">Map Phase</div>
                  <div className="font-mono font-extrabold text-sm text-info-blue">
                    {mapReduceResult.mapDurationMs} ms
                  </div>
                </div>
                <div className="rounded-xl bg-warm-cream p-3">
                  <div className="text-muted-gray">Shuffle &amp; Group</div>
                  <div className="font-mono font-extrabold text-sm text-warning-amber">
                    {mapReduceResult.shuffleDurationMs} ms ({mapReduceResult.shuffleGroups.length} keys)
                  </div>
                </div>
                <div className="rounded-xl bg-dark-coffee text-warm-cream p-3">
                  <div className="text-warm-sand/70">Total Reduce Pipeline</div>
                  <div className="font-mono font-extrabold text-sm text-caramel">
                    {mapReduceResult.totalDurationMs} ms
                  </div>
                </div>
              </div>

              {/* 3-Column Pipeline Visualization */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* MAP */}
                <div className="rounded-2xl border border-soft-border bg-warm-cream/40 p-4 space-y-2.5">
                  <div className="font-extrabold text-dark-coffee">
                    1. MAP PHASE ({mapReduceResult.workerCount} Workers)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {mapReduceResult.workerLoads.map((w) => (
                      <div
                        key={w.workerId}
                        className="rounded-lg bg-white border border-soft-border px-2.5 py-1.5 text-[11px]"
                      >
                        <strong>Worker #{w.workerId}</strong>: {w.emitted} emits
                      </div>
                    ))}
                  </div>
                  <div className="font-mono text-[10px] bg-white border border-soft-border rounded-xl p-2.5 max-h-44 overflow-y-auto space-y-1">
                    {mapReduceResult.sampleMapEmits.slice(0, 12).map((em, i) => (
                      <div key={i} className="truncate">
                        W{em.workerId}: emit(&quot;{em.key}&quot;, {em.value})
                      </div>
                    ))}
                  </div>
                </div>

                {/* SHUFFLE */}
                <div className="rounded-2xl border border-soft-border bg-warm-cream/40 p-4 space-y-2.5">
                  <div className="font-extrabold text-dark-coffee">2. SHUFFLE &amp; PARTITION</div>
                  <div className="font-mono text-[10px] bg-white border border-soft-border rounded-xl p-2.5 max-h-56 overflow-y-auto space-y-1.5">
                    {mapReduceResult.shuffleGroups.map((g) => (
                      <div key={g.key}>
                        <span className="text-caramel font-bold">[P{g.partition}]</span>{" "}
                        <strong>{g.key}</strong> → [{g.values.slice(0, 5).join(", ")}
                        {g.values.length > 5 ? ", ..." : ""}]
                      </div>
                    ))}
                  </div>
                </div>

                {/* REDUCE */}
                <div className="rounded-2xl border border-soft-border bg-warm-cream/40 p-4 space-y-2.5">
                  <div className="font-extrabold text-dark-coffee">3. REDUCE OUTPUT (AGREGASI)</div>
                  <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                    {mapReduceResult.reduced.map((r) => (
                      <div key={r.key} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-dark-coffee truncate">
                            {r.key} ({r.totalCount}×)
                          </span>
                          <span className="font-extrabold text-coffee-brown shrink-0">
                            {formatRupiah(r.totalValue)} ({r.sharePercent}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-white overflow-hidden border border-soft-border">
                          <div
                            className="h-full bg-gradient-to-r from-dark-coffee to-caramel"
                            style={{ width: `${Math.max(4, r.sharePercent)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Bonus: Data Virtualization Federated View */}
            <div className="rustic-card p-5 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="font-extrabold text-sm text-dark-coffee">
                    Bonus Demo: Data Virtualization (<code className="font-mono">/api/cloud/virtual-view</code>)
                  </h3>
                  <p className="text-[11px] text-muted-gray">
                    Federasi real-time 3 sumber data heterogen (PostgreSQL + Object Storage + Serverless Runtime) tanpa duplikasi ETL fisik.
                  </p>
                </div>
                <button onClick={loadCloudTelemetry} className="rustic-btn-outline text-xs py-1.5">
                  Query Ulang Virtual View
                </button>
              </div>
              <pre className="rounded-2xl bg-[#1C1613] text-emerald-300 p-4 font-mono text-[11px] overflow-x-auto max-h-64">
                {JSON.stringify(virtualView, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
