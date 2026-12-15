import { NextResponse } from "next/server";
import os from "os";
import { getSupabaseServerClient, isServerSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const mem = process.memoryUsage();
  const configured = isServerSupabaseConfigured();

  let tableStats: Record<string, unknown> | null = null;
  let dbLatencyMs: number | null = null;
  let storageFileCount = 0;
  let storageTotalBytes = 0;

  if (configured) {
    const sb = getSupabaseServerClient();
    if (sb) {
      const t0 = Date.now();
      const { data } = await sb.rpc("get_cloud_table_stats");
      dbLatencyMs = Date.now() - t0;
      if (data && typeof data === "object") {
        tableStats = data as Record<string, unknown>;
      }
      const folders = ["", "products", "qris", "demo"];
      for (const folder of folders) {
        const { data: files } = await sb.storage.from("pos-media").list(folder, { limit: 100 });
        for (const f of files ?? []) {
          if (!f.id || f.name === ".emptyFolderPlaceholder") continue;
          storageFileCount++;
          const meta = (f.metadata ?? {}) as { size?: number };
          storageTotalBytes += Number(meta.size ?? 0);
        }
      }
    }
  }

  return NextResponse.json({
    timestamp: new Date().toISOString(),
    virtualization: {
      environment: process.env.VERCEL
        ? "Vercel Serverless MicroVM (Firecracker)"
        : process.env.DOCKER_CONTAINER === "true"
          ? "Docker OCI Container (Alpine Linux)"
          : "Host Virtualized Node.js Process",
      nodeVersion: process.version,
      osPlatform: `${os.platform()} ${os.release()}`,
      arch: os.arch(),
      cpuCores: os.cpus().length,
      uptimeSeconds: Math.floor(process.uptime()),
      region: process.env.VERCEL_REGION || "ap-southeast-1 (default)",
      memory: {
        rssBytes: mem.rss,
        heapUsedBytes: mem.heapUsed,
        heapTotalBytes: mem.heapTotal,
        externalBytes: mem.external,
        systemFreeBytes: os.freemem(),
        systemTotalBytes: os.totalmem(),
      },
    },
    database: {
      connected: Boolean(tableStats),
      configured,
      latencyMs: dbLatencyMs,
      tableStats,
    },
    storage: {
      bucket: "pos-media",
      connected: configured,
      fileCount: storageFileCount,
      usedBytes: storageTotalBytes,
      quotaBytes: 100 * 1024 * 1024,
    },
    envChecklist: {
      NEXT_PUBLIC_SUPABASE_URL: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
      NEXT_PUBLIC_SUPABASE_ANON_KEY: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      SUPABASE_SERVICE_ROLE_KEY: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      VERCEL: Boolean(process.env.VERCEL),
    },
  });
}
