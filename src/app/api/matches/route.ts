import { userRoute } from "@/lib/http";
import { listMatches } from "@/lib/queries";

export const GET = userRoute({}, async ({ user }) => ({ matches: await listMatches(user.id) }));
