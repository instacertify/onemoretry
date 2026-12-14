/** Status names from the master instructions. Transitions are enforced in later steps. */

export const quotationStatus = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED_INTERNAL",
  "SENT",
  "VIEWED",
  "ACCEPTED",
  "CHANGES_REQUESTED",
  "REJECTED",
  "EXPIRED",
  "SUPERSEDED",
  "CONVERTED",
] as const;

export const leadStatus = [
  "NEW",
  "NEEDS_INFO",
  "CONTACTED",
  "QUALIFIED",
  "QUOTED",
  "WON",
  "LOST",
  "JUNK",
  "DUPLICATE",
] as const;

export type QuotationStatus = (typeof quotationStatus)[number];
export type LeadStatus = (typeof leadStatus)[number];
