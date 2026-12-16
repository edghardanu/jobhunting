import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Pengalihan cepat untuk pengunjung tanpa cookie sesi. Ini bukan pemeriksaan keamanan:
 * sesi dan kepemilikan data tetap diperiksa di setiap halaman dan endpoint.
 */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request, { cookiePrefix: "lamar" })) return NextResponse.next();
  return NextResponse.redirect(new URL("/masuk", request.url));
}

export const config = {
  matcher: ["/dashboard/:path*", "/lowongan/:path*", "/lamaran/:path*", "/pengaturan/:path*", "/admin/:path*", "/onboarding/:path*", "/persetujuan/:path*"],
};
