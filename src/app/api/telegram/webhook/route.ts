import type { Update } from "grammy/types";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/ids";
import { reportError } from "@/lib/log";
import { kickQueue } from "@/lib/queue/queue";
import { handleUpdate } from "@/lib/telegram/bot";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const given = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!env.TELEGRAM_WEBHOOK_SECRET || !safeEqual(given, env.TELEGRAM_WEBHOOK_SECRET)) {
    return NextResponse.json({ error: { code: "tidak_sah", message: "Ditolak." } }, { status: 401 });
  }
  try {
    await handleUpdate((await req.json()) as Update);
  } catch (error) {
    // Dijawab 200 supaya Telegram tidak mengirim ulang pembaruan yang sama terus-menerus.
    await reportError("telegram.webhook", error);
  }
  kickQueue();
  return NextResponse.json({ ok: true });
}
