import { describe, expect, it } from "vitest";

import { applyMigrations, type QueryClient } from "./migrate";

class MemoryDb implements QueryClient {
  applied: string[] = [];
  statements: string[] = [];

  async query(sql: string, params?: unknown[]) {
    this.statements.push(sql);
    if (sql.startsWith("SELECT id FROM hub.schema_migrations")) {
      return { rows: this.applied.map((id) => ({ id })) };
    }
    if (sql.startsWith("INSERT INTO hub.schema_migrations")) {
      this.applied.push(String(params?.[0]));
    }
    return { rows: [] };
  }
}

describe("applyMigrations", () => {
  it("creates the hub schema and applies each file once", async () => {
    const db = new MemoryDb();
    const migrations = [
      { id: "001_hub_schema.sql", sql: "CREATE SCHEMA IF NOT EXISTS hub;" },
      { id: "002_example.sql", sql: "CREATE TABLE hub.example(id int);" },
    ];

    const first = await applyMigrations(db, migrations);
    const second = await applyMigrations(db, migrations);

    expect(first).toEqual(["001_hub_schema.sql", "002_example.sql"]);
    expect(second).toEqual([]);
    expect(
      db.statements.filter((sql) => sql === "CREATE SCHEMA IF NOT EXISTS hub"),
    ).toHaveLength(2);
    expect(db.applied).toEqual(["001_hub_schema.sql", "002_example.sql"]);
  });
});
