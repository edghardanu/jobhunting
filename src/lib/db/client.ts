import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { env } from "../env";
import * as schema from "./schema";
import { serializeClient } from "./serialize";

export type Db = LibSQLDatabase<typeof schema>;

const store = globalThis as unknown as { __lamarDb?: { client: Client; db: Db } };

function connect() {
  const url = env.TURSO_DATABASE_URL;
  const isFile = url.startsWith("file:");
  if (isFile) mkdirSync(dirname(url.slice("file:".length)), { recursive: true });
  const raw = createClient({ url, authToken: env.TURSO_AUTH_TOKEN, timeout: 5000 });
  const client = isFile ? serializeClient(raw) : raw;
  return { client, db: drizzle(client, { schema }) };
}

const instance = (store.__lamarDb ??= connect());

export const libsql = instance.client;
export const db = instance.db;
export { schema };
