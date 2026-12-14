import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";

import { brand, phaseZeroMessage } from "./brand.ts";

const portalRoot = new URL("..", import.meta.url);

describe("portal brand", () => {
  it("uses the Instacertify logo colours and files", () => {
    assert.equal(brand.name, "Instacertify");
    assert.equal(brand.tagline, "certifications made simple");
    assert.equal(brand.blue, "#065175");
    assert.equal(brand.orange, "#EC691F");
    assert.equal(existsSync(new URL(`public${brand.logo}`, portalRoot)), true);
    assert.equal(existsSync(new URL(`public${brand.mark}`, portalRoot)), true);
    assert.equal(existsSync(new URL("app/icon.png", portalRoot)), true);
  });

  it("does not promise a live quote flow yet", () => {
    assert.match(phaseZeroMessage, /later phases/);
    assert.match(phaseZeroMessage, /does not connect to the CRM/);
  });
});
