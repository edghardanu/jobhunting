import { AsyncLocalStorage } from "node:async_hooks";
import type { Client, Transaction } from "@libsql/client";

/** Menandai kode yang sedang berada di dalam withTx. */
export const transactionScope = new AsyncLocalStorage<true>();

/**
 * Driver berkas lokal bersifat sinkron: menunggu kunci tulis akan membekukan event loop,
 * termasuk transaksi yang memegang kunci itu. Karena itu operasi dalam satu proses
 * dijalankan bergiliran. Turso jarak jauh tidak memakai pembungkus ini.
 */
export function serializeClient(client: Client): Client {
  let tail: Promise<void> = Promise.resolve();

  async function acquire() {
    if (transactionScope.getStore()) {
      throw new Error("Query di luar transaksi dipanggil dari dalam withTx. Pakai objek tx.");
    }
    const previous = tail;
    let release!: () => void;
    tail = new Promise<void>((resolve) => (release = resolve));
    await previous;
    return release;
  }

  const guarded = new Set<PropertyKey>(["execute", "batch", "migrate", "executeMultiple"]);

  return new Proxy(client, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target) as unknown;
      if (typeof value !== "function") return value;
      const call = value.bind(target) as (...args: unknown[]) => Promise<unknown>;
      if (guarded.has(prop)) {
        return async (...args: unknown[]) => {
          const release = await acquire();
          try {
            return await call(...args);
          } finally {
            release();
          }
        };
      }
      if (prop === "transaction") {
        return async (...args: unknown[]) => {
          const release = await acquire();
          try {
            return releaseWhenDone((await call(...args)) as Transaction, release);
          } catch (error) {
            release();
            throw error;
          }
        };
      }
      return call;
    },
  });
}

function releaseWhenDone(tx: Transaction, release: () => void): Transaction {
  return new Proxy(tx, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target) as unknown;
      if (typeof value !== "function") return value;
      if (prop === "commit" || prop === "rollback") {
        return async () => {
          try {
            await value.call(target);
          } finally {
            release();
          }
        };
      }
      if (prop === "close") {
        return () => {
          value.call(target);
          release();
        };
      }
      return value.bind(target);
    },
  });
}
