import { NextResponse } from "next/server";
import { getSupabaseServerClient, isServerSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();
  const configured = isServerSupabaseConfigured();
  let dbConnected = false;
  let dbLatencyMs: number | null = null;
  let dbError: string | null = null;

  if (configured) {
    const sb = getSupabaseServerClient();
    if (sb) {
      const t0 = Date.now();
      const { error } = await sb.from("business_settings").select("id").limit(1);
      dbLatencyMs = Date.now() - t0;
      if (error) {
        dbError = error.message;
      } else {
        dbConnected = true;
      }
    }
  }

  const runtimePlatform = process.env.VERCEL
    ? "Vercel Serverless / Edge Network"
    : process.env.WEBSITE_SITE_NAME
      ? "Microsoft Azure App Service / Container"
      : process.env.DOCKER_CONTAINER === "true"
        ? "Docker Container Runtime"
        : "Local Node.js Runtime";

  return NextResponse.json({
    status: "ok",
    service: "angkringan-6sks-cloud-pos",
    timestamp: new Date().toISOString(),
    totalResponseMs: Date.now() - startedAt,
    cloud: {
      provider: process.env.NEXT_PUBLIC_CLOUD_PROVIDER || "Vercel + Supabase",
      runtimePlatform,
      region: process.env.VERCEL_REGION || process.env.WEBSITE_REGION || "local-dev",
      deploymentUrl: process.env.VERCEL_URL || process.env.NEXT_PUBLIC_APP_URL || "localhost:3000",
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
    },
    supabase: {
      configured,
      dbConnected,
      dbLatencyMs,
      dbError,
      hasServiceRoleKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    },
  });
}
