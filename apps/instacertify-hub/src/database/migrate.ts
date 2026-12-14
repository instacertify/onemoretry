import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export type QueryResult = {
  rows: Array<Record<string, unknown>>;
};

export type QueryClient = {
  query(sql: string, params?: unknown[]): Promise<QueryResult>;
};

export type Migration = {
  id: string;
  sql: string;
};

const MIGRATIONS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS hub.schema_migrations (
  id text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
)`;

export async function applyMigrations(
  client: QueryClient,
  migrations: Migration[],
): Promise<string[]> {
  await client.query("CREATE SCHEMA IF NOT EXISTS hub");
  await client.query(MIGRATIONS_TABLE_SQL);
  const existing = await client.query("SELECT id FROM hub.schema_migrations");
  const applied = new Set(existing.rows.map((row) => String(row.id)));
  const newlyApplied: string[] = [];

  for (const migration of migrations) {
    if (applied.has(migration.id)) {
      continue;
    }
    await client.query(migration.sql);
    await client.query("INSERT INTO hub.schema_migrations (id) VALUES ($1)", [
      migration.id,
    ]);
    newlyApplied.push(migration.id);
  }

  return newlyApplied;
}

export async function loadMigrations(directory: string): Promise<Migration[]> {
  const entries = (await readdir(directory))
    .filter((name) => name.endsWith(".sql"))
    .sort();
  const migrations: Migration[] = [];
  for (const name of entries) {
    const sql = await readFile(path.join(directory, name), "utf8");
    migrations.push({ id: name, sql });
  }
  return migrations;
}

export async function migrateDatabase(
  databaseUrl: string,
  directory: string,
): Promise<string[]> {
  const { Client } = await import("pg");
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const migrations = await loadMigrations(directory);
    return await applyMigrations(client, migrations);
  } finally {
    await client.end();
  }
}
