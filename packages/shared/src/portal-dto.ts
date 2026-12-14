import { z } from "zod";

/** Keys that must never appear in a customer portal response. */
export const forbiddenPortalKeys = [
  "unitCost",
  "costInr",
  "marginInr",
  "marginPercent",
  "internalCostInr",
  "purchasePrice",
  "purchasePriceInr",
  "lab",
  "recommendedLab",
  "rawPayload",
  "secretRef",
] as const;

export const portalHealthDto = z
  .object({
    status: z.literal("ok"),
  })
  .strict();

export function findForbiddenPortalKeys(value: unknown): string[] {
  const found = new Set<string>();
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const item of node) {
        visit(item);
      }
      return;
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    for (const [key, child] of Object.entries(node)) {
      if ((forbiddenPortalKeys as readonly string[]).includes(key)) {
        found.add(key);
      }
      visit(child);
    }
  };
  visit(value);
  return [...found];
}
