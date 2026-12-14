import { describe, expect, it } from "vitest";

import { pingPostgres } from "./postgres-ping";

describe("postgres ping", () => {
  it("returns false when postgres is not there", async () => {
    await expect(
      pingPostgres("postgres://postgres:secret@127.0.0.1:1/hub"),
    ).resolves.toBe(false);
  });
});
