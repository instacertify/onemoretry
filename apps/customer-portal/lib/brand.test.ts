import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { brand, phaseZeroMessage } from "./brand.ts";

describe("portal brand", () => {
  it("uses the provisional Instacertify colours", () => {
    assert.equal(brand.name, "Instacertify");
    assert.match(brand.blue, /^#[0-9A-F]{6}$/);
    assert.match(brand.orange, /^#[0-9A-F]{6}$/);
  });

  it("does not promise a live quote flow yet", () => {
    assert.match(phaseZeroMessage, /later phases/);
    assert.match(phaseZeroMessage, /does not connect to the CRM/);
  });
});
