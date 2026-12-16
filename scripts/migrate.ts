import { migrate } from "drizzle-orm/libsql/migrator";
import { env } from "../src/lib/env";
import { db, libsql } from "../src/lib/db/client";

async function main() {
  if (env.TURSO_DATABASE_URL.startsWith("file:")) {
    // Beberapa proses (dev server, worker) memakai berkas yang sama.
    await libsql.execute("PRAGMA journal_mode = WAL");
  }
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log(`Migrasi selesai: ${env.TURSO_DATABASE_URL}`);
  libsql.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
