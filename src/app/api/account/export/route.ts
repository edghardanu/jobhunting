import { exportAccount } from "@/lib/account";
import { userRoute } from "@/lib/http";
import { localDay } from "@/lib/time";

export const GET = userRoute({ skipConsent: true, perMinute: 5 }, async ({ user }) => {
  const data = await exportAccount(user.id);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="lamarotomatis-${localDay(new Date(), user.timezone)}.json"`,
      "Cache-Control": "no-store",
    },
  });
});
