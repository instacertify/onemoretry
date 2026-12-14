import path from "node:path";

import { migrateDatabase } from "../database/migrate";

async function main() {
  const databaseUrl = process.env.HUB_DATABASE_URL?.trim();
  if (!databaseUrl) {
    console.log("HUB_DATABASE_URL is not set. Skipping Hub migrations.");
    return;
  }

  const directory =
    process.env.MIGRATIONS_DIR ?? path.join(process.cwd(), "migrations");
  const applied = await migrateDatabase(databaseUrl, directory);
  if (applied.length === 0) {
    console.log("Hub schema is already up to date.");
    return;
  }
  console.log(`Applied Hub migrations: ${applied.join(", ")}`);
}

if (require.main === module) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Migration failed";
    console.error(message);
    process.exit(1);
  });
}
