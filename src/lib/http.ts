import "server-only";
import { connection, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getConsents, getSessionUser, type SessionUser } from "./auth/session";
import { env } from "./env";
import { AppError } from "./errors";
import { reportError } from "./log";
import { kickQueue } from "./queue/queue";
import { enforceRateLimit } from "./rate-limit";
import { MINUTE } from "./time";

type Context = { params: Promise<Record<string, string>> };
type Result = Response | object | undefined | void;

type Options = {
  /** Batas per pengguna per menit. */
  perMinute?: number;
  admin?: boolean;
  /** Ekspor, hapus akun, dan pemberian persetujuan tetap bisa tanpa persetujuan aktif. */
  skipConsent?: boolean;
};

export function errorResponse(error: unknown, scope: string) {
  if (error instanceof AppError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message, fields: error.fields } },
      { status: error.status },
    );
  }
  if (error instanceof z.ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) fields[issue.path.join(".") || "_"] ??= issue.message;
    return NextResponse.json(
      { error: { code: "data_tidak_valid", message: error.issues[0]?.message ?? "Data tidak valid.", fields } },
      { status: 422 },
    );
  }
  void reportError(scope, error);
  return NextResponse.json(
    { error: { code: "galat_server", message: "Terjadi gangguan. Coba lagi sebentar lagi." } },
    { status: 500 },
  );
}

function assertSameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return;
  const allowed = [new URL(env.APP_URL).host, req.headers.get("host")];
  if (!allowed.includes(new URL(origin).host)) {
    throw new AppError(403, "asal_ditolak", "Permintaan ditolak.");
  }
}

/** Pembungkus endpoint: login, persetujuan, asal permintaan, rate limit, dan galat. */
export function userRoute(
  options: Options,
  handler: (args: { req: NextRequest; user: SessionUser; params: Record<string, string> }) => Promise<Result>,
) {
  return async (req: NextRequest, context: Context) => {
    const scope = `${req.method} ${req.nextUrl.pathname.replace(/\/[a-z0-9]{20}(?=\/|$)/g, "/[id]")}`;
    // Saat build, endpoint GET ikut dijalankan. connection() menghentikannya di sini.
    await connection();
    try {
      const user = await getSessionUser();
      if (!user) throw new AppError(401, "belum_masuk", "Sesi Anda berakhir. Masuk lagi untuk melanjutkan.");
      const mutating = req.method !== "GET";
      if (mutating) assertSameOrigin(req);
      if (options.admin && !user.isAdmin) throw new AppError(403, "bukan_admin", "Halaman ini khusus admin.");
      await enforceRateLimit(`api:${user.id}:${scope}`, options.perMinute ?? (mutating ? 30 : 120), MINUTE);
      if (!options.skipConsent && !(await getConsents(user.id)).has("pemrosesan_data")) {
        throw new AppError(403, "perlu_persetujuan", "Setujui pemrosesan data untuk melanjutkan.");
      }
      const result = await handler({ req, user, params: await context.params });
      if (mutating) kickQueue();
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (error) {
      return errorResponse(error, scope);
    }
  };
}

export async function readJson<T extends z.ZodType>(req: NextRequest, schema: T): Promise<z.output<T>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new AppError(400, "format_salah", "Format data tidak dikenali.");
  }
  return schema.parse(body);
}
