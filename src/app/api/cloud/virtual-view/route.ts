import { NextResponse } from "next/server";
import { getSupabaseServerClient, isServerSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * DATA VIRTUALIZATION ENDPOINT:
 * Menggabungkan 3 sumber data heterogen secara virtual tanpa duplikasi fisik (ETL):
 *  1. Transactional Relational Store (Supabase PostgreSQL: orders + products + inventory)
 *  2. Distributed Object Storage (Supabase Storage: bucket pos-media metadata)
 *  3. Compute Runtime Telemetry (Vercel Serverless / Docker Container state)
 */
export async function GET() {
  const generatedAt = new Date().toISOString();
  const configured = isServerSupabaseConfigured();

  let relationalLayer: Record<string, unknown> = {
    source: "Local Demo Sandbox (Set NEXT_PUBLIC_SUPABASE_URL untuk live PostgreSQL)",
    totalProducts: 21,
    activeOrders: 2,
    lowStockCount: 1,
  };

  let objectStorageLayer: Record<string, unknown> = {
    source: "Public Static Fallback (/images/qris-default.jpg)",
    bucket: "pos-media",
    objects: 1,
  };

  if (configured) {
    const sb = getSupabaseServerClient();
    if (sb) {
      const [prods, orders, inv, files] = await Promise.all([
        sb.from("products").select("id, name, product_type, base_price", { count: "exact" }).limit(5),
        sb.from("orders").select("id, transaction_no, total, status, payment_method", { count: "exact" }).order("created_at", { ascending: false }).limit(5),
        sb.from("inventory").select("product_id, quantity, min_stock"),
        sb.storage.from("pos-media").list("products", { limit: 20 }),
      ]);

      const lowStock = (inv.data ?? []).filter(
        (i) => Number(i.quantity) <= Number(i.min_stock)
      ).length;

      relationalLayer = {
        source: "Supabase Managed PostgreSQL 15 (Live)",
        totalProducts: prods.count ?? 0,
        totalOrders: orders.count ?? 0,
        lowStockCount: lowStock,
        latestOrdersSample: orders.data ?? [],
      };

      objectStorageLayer = {
        source: "Supabase Object Storage CDN (Live)",
        bucket: "pos-media",
        productMediaCount: (files.data ?? []).filter((f) => f.id).length,
      };
    }
  }

  return NextResponse.json({
    virtualViewName: "v_angkringan6sks_federated_cloud_state",
    pattern: "Data Virtualization (Federated Multi-Source Query without Physical ETL)",
    generatedAt,
    sourcesMerged: 3,
    federatedPayload: {
      relationalDatabase: relationalLayer,
      distributedObjectStorage: objectStorageLayer,
      computeRuntime: {
        source: process.env.VERCEL ? "Vercel Serverless Function" : "Node.js Container Runtime",
        region: process.env.VERCEL_REGION || "local",
        nodeVersion: process.version,
        uptimeSeconds: Math.floor(process.uptime()),
        heapUsedMB: Number((process.memoryUsage().heapUsed / (1024 * 1024)).toFixed(2)),
      },
    },
  });
}
