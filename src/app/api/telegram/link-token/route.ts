import QRCode from "qrcode";
import { userRoute } from "@/lib/http";
import { createLinkToken } from "@/lib/telegram/link";
import { usesLocalBot } from "@/lib/telegram/transport";

export const POST = userRoute({ perMinute: 6 }, async ({ user }) => {
  const { url, token, expiresAt } = await createLinkToken(user.id);
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 240 });
  // Token mentah hanya dibutuhkan simulator lokal.
  return { url, qr, expiresAt, localToken: usesLocalBot ? token : null };
});
