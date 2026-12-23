import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { isRemoteMode } from "@/lib/remote-mode";
import { sslczEnabled } from "@/lib/sslcommerz";

export const dynamic = "force-dynamic";

/**
 * GET /api/health — deployment health probe.
 * Reports database connectivity, payment gateway mode and optional remote bridge state
 * without exposing any secrets or configuration values.
 */
export async function GET() {
  const startedAt = Date.now();
  let database: "connected" | "disconnected" = "disconnected";
  let databaseError: string | null = null;

  try {
    await connectDB();
    database = mongoose.connection.readyState === 1 ? "connected" : "disconnected";
  } catch (error: any) {
    databaseError = "Database connection failed.";
    console.error("[caresync:health]", error?.message || error);
  }

  const healthy = database === "connected";
  const body: Record<string, unknown> = {
    success: healthy,
    status: healthy ? "ok" : "degraded",
    service: "caresync-client",
    database,
    paymentsMode: sslczEnabled() ? "sslcommerz" : "sandbox",
    sslczLive: sslczEnabled() && process.env.SSLCZ_IS_LIVE === "true",
    remoteMode: isRemoteMode(),
    uptimeSeconds: Math.round(process.uptime()),
    responseTimeMs: Date.now() - startedAt,
    timestamp: new Date().toISOString(),
  };
  if (databaseError) body.error = databaseError;

  return NextResponse.json(body, {
    status: healthy ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
