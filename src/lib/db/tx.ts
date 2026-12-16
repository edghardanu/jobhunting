import { db, type Db } from "./client";
import { transactionScope } from "./serialize";

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const isBusy = (error: unknown): boolean => {
  if (!(error instanceof Error)) return false;
  return /SQLITE_BUSY|database is locked/i.test(error.message) || isBusy(error.cause);
};

/** Transaksi tulis dengan percobaan ulang saat database sedang dikunci proses lain. */
export async function withTx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.transaction((tx) => transactionScope.run(true, () => fn(tx)));
    } catch (error) {
      if (attempt >= 5 || !isBusy(error)) throw error;
      await new Promise((r) => setTimeout(r, 50 * attempt));
    }
  }
}
