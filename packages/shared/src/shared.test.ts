import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { brand } from "./brand.ts";
import { addMoney, money } from "./money.ts";
import { findForbiddenPortalKeys, portalHealthDto } from "./portal-dto.ts";
import { quotationStatus } from "./status.ts";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));

describe("shared stubs", () => {
  it("uses the supplied logo colours and files", () => {
    assert.equal(brand.blue, "#065175");
    assert.equal(brand.orange, "#EC691F");
    assert.equal(existsSync(`${repoRoot}/${brand.logoFile}`), true);
    assert.equal(existsSync(`${repoRoot}/${brand.markFile}`), true);
  });

  it("adds money without binary floating point", () => {
    assert.equal(addMoney("0.10", "0.20"), "0.30");
    assert.equal(money("10"), "10.00");
  });

  it("names the quote statuses and blocks internal portal keys", () => {
    assert.equal(quotationStatus[0], "DRAFT");
    assert.deepEqual(portalHealthDto.parse({ status: "ok" }), {
      status: "ok",
    });
    assert.deepEqual(
      findForbiddenPortalKeys({
        quote: { total: "100.00", marginInr: "9.00", lab: { name: "x" } },
      }),
      ["marginInr", "lab"],
    );
  });
});
