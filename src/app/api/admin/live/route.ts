import { adminData, isAdminTab, versionOf } from "@/lib/admin";
import { AppError } from "@/lib/errors";
import { userRoute } from "@/lib/http";

/** Sidik isi satu tab admin. Halaman dimuat ulang hanya bila sidiknya berubah. */
export const GET = userRoute({ admin: true }, async ({ req }) => {
  const tab = req.nextUrl.searchParams.get("tab");
  if (!isAdminTab(tab)) throw new AppError(404, "tidak_ditemukan", "Bagian admin tidak ditemukan.");
  return { version: versionOf(await adminData[tab]()) };
});
