import { userRoute } from "@/lib/http";
import { getShellState } from "@/lib/queries";
import { unlink } from "@/lib/telegram/link";

export const GET = userRoute({}, async ({ user }) => ({ state: (await getShellState(user.id)).telegram }));
export const DELETE = userRoute({}, async ({ user }) => unlink(user.id));
