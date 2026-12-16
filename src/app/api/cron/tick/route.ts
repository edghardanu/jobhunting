import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/ids";
import { reportError } from "@/lib/log";
import { tick } from "@/lib/queue/schedule";

export const maxDuration = 60;

async function handle(req: NextRequest) {
  const given = req.headers.get("authorization") ?? "";
  if (!env.CRON_SECRET || !safeEqual(given, `Bearer ${env.CRON_SECRET}`)) {
    return NextResponse.json({ error: { code: "tidak_sah", message: "Ditolak." } }, { status: 401 });
  }
  try {
    return NextResponse.json({ processed: await tick() });
  } catch (error) {
    await reportError("jadwal", error);
    return NextResponse.json({ error: { code: "galat_server", message: "Gagal." } }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
