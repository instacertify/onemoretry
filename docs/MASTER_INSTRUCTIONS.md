# INSTACERTIFY CRM — MASTER INSTRUCTIONS FOR THE CODING AGENT (Grok in Cursor)

**Build from scratch, step by step. This file is the single source of truth.**
Save it as `docs/MASTER_INSTRUCTIONS.md` in a new, empty repository.

---

## PART A — CONTEXT AND NON-NEGOTIABLE RULES

### A1. The business
Instacertify Labs Pvt Ltd (Noida, India) is a certification and compliance consultancy covering BIS (CRS/ISI), EPR, REACH, RoHS, LMPC, CDSCO, FSSAI, WPC, ISO, CE and more. It sells:
- **Consulting / certification projects**, handled on government portals for the customer.
- **Testing**, carried out at third-party ISO/IEC 17025-accredited partner labs. Instacertify buys a test from a lab at a *purchase price* and sells it to the customer at a *sell price*.

The team is small: an Admin, an Ops Manager, Sales, and Operations. The owner, Nikhil, is **not a developer**. Every step must end with a plain-English summary and a click-by-click test guide.

### A2. What we are building
A CRM built on **Twenty** (open-source CRM, https://github.com/twentyhq/twenty) to cover:
1. Lead capture from many sources, with source tracking.
2. Quotation library and quotations: multi-currency, INR primary, customer approval by link.
3. Zoho Books sync: Zoho is the accounting master; we push PIs and pull invoices and payments.
4. Consulting/certification projects with work logs, a customer "drive", a credentials vault and renewal reminders.
5. A document library, plus customer upload links with delete, re-upload and freeze.
6. Testing: a lab price library, cheapest-lab suggestion, TRFs, QR labels, full sample tracking, and report mapping.
7. Dashboards for sales, receivables, testing margin, lead-source ROI and social/other insights.
8. Connector slots for HRMS (future), Zoho Social and any additional insight API.

### A3. Rules. Obey them on every task.
1. **Do NOT fork or edit Twenty source code.** Run Twenty as its official Docker image, pinned to a version. All customization goes in:
   - `apps/twenty-app`: a **Twenty App** made with the Twenty SDK (`defineObject`, `defineField`, `defineRole`, views, logic functions, front components).
   - `apps/hub`: a **NestJS** service for integrations, the customer portal API, PDFs, QR codes, FX rates and jobs.
   - `apps/portal`: a **Next.js** customer-facing site.
2. **Read the live Twenty docs before using any SDK or API feature.** Start from the index at `https://docs.twenty.com/llms.txt`. If the Twenty "Agent Skills" for coding agents are available, install and follow them. Twenty changes quickly, so never guess an SDK signature. If the docs differ from this file on *how*, follow the docs and record the difference in `docs/DECISIONS.md`. If they differ on *what* (business rules), ask the owner.
3. **Pin versions.** Twenty Docker image tag, `twenty-sdk`, Node and package versions are all pinned. Record them in `docs/DECISIONS.md`.
4. **Three environments: dev, staging, production.** Each has its own database, Redis, storage bucket, `.env` and Zoho connection. Dev and staging use a Zoho test organization, never production.
5. **One step at a time.** Do only the step you are given in Part F. Use one branch per step (`step-XX-name`), commit small, then stop and report.
6. **Every schema change is versioned** through Twenty App definitions or Hub migrations (Prisma or TypeORM migrations). No manual DB edits, ever.
7. **Tests before deploy.** Unit tests for logic, integration tests with mocked HTTP for every external API, and Playwright E2E for main flows. CI must be green.
8. **No secrets in the repo.** Use `.env` (gitignored) and `.env.example` with placeholders only. Never print secrets in logs.
9. **The customer never sees internal data.** That includes purchase price, cost, margin, lab name/contact (unless explicitly enabled), internal notes, other customers and internal staff details. See PART D3. This is a release blocker.
10. **INR is the primary currency.** Every amount is stored as amount + currency + INR equivalent at a recorded rate. Number documents by Indian financial year (April–March).
11. **Everything maps to a Company (customer).** No orphan records. The Company page shows the whole history.
12. **Audit everything:** create, update, delete, status change, share, freeze, export and credential reveal (who, what, when, before/after).
13. **Ask, don't invent.** If a business rule is unclear, stop and ask the owner.
14. **Admin account:** email `nikhil@instacertify.com`. The password comes only from `SEED_ADMIN_PASSWORD` in `.env`. Never write it in any file.

---

## PART B — ARCHITECTURE

### B1. Diagram
```
  instacertify.com forms ─┐
  IndiaMART (pull) ───────┤
  Google Ads lead forms ──┼──▶  HUB (NestJS, apps/hub)  ──▶ Zoho Books API (India DC)
  Phone / IVR webhook ────┤      • lead ingest + dedupe  ──▶ Zoho Social / custom insight APIs
  Manual entry ───────────┘      • quote PDF + share     ──▶ HRMS (future)
                                 • portal API            ──▶ FX provider (weekly)
                                 • QR / labels / track   ──▶ ERPNext (one-time import)
                                 • jobs (BullMQ/Redis)
                                        │  Twenty API (API key)
                                        ▼
  Staff ──▶ crm.instacertify.com   TWENTY (official Docker image, pinned)
                                   + "instacertify" Twenty App (objects, fields,
                                     roles, views, logic functions, front components)

  Customers ──▶ portal.instacertify.com (Next.js, apps/portal) ──▶ Hub /api/v1/portal/* ONLY
  QR scans  ──▶ track.instacertify.com  (served by Hub)
```

### B2. Repository layout (create exactly this)
```
instacertify-crm/
  apps/
    twenty-app/          # scaffolded with: npx create-twenty-app@latest
    hub/                 # NestJS + Prisma + BullMQ
    portal/              # Next.js (App Router) + Tailwind
  packages/
    shared/              # shared TS types, zod schemas, status enums, money/FX utils
  infra/
    docker-compose.dev.yml      # twenty (NODE_ENV=development) + postgres + redis + minio + clamav + hub + portal
    docker-compose.staging.yml
    docker-compose.prod.yml
    caddy/ or nginx/            # reverse proxy configs
    backup/                     # backup + restore scripts
  docs/
    MASTER_INSTRUCTIONS.md  DECISIONS.md  RUNBOOK.md  API.md  TEST_GUIDE.md
  .cursor/rules/instacertify.mdc
  .env.example
  .github/workflows/ci.yml
```
- Package manager: Yarn 4 workspaces, or whatever the Twenty SDK requires. Check its docs.
- Node: the version required by the Twenty SDK docs.

### B3. Hosting
- **Server:** Hostinger VPS (Ubuntu) with Docker Compose. DNS and proxy through Cloudflare, Full (strict) SSL.
- **Subdomains:** `crm.`, `hub.`, `portal.`, `track.`, plus `staging-crm.`, `staging-hub.`, `staging-portal.`, `staging-track.`
- **Storage:** S3-compatible (MinIO on the VPS or Cloudflare R2). Buckets are private, files are served only through signed URLs, and each environment has its own buckets.
- **Twenty app deployment:** in development, the app live-syncs to a Twenty server running in development mode. Staging and production need the SDK's deploy/publish command. Follow the Publishing docs.

### B4. Branding
Use Instacertify blue and orange: colourful, dashboard-led, not bland. This applies to the portal, PDFs, emails, QR labels and Hub-served dashboards. Do not restyle Twenty core. Put brand tokens (hex values, logo files) in `packages/shared/brand.ts`, and ask the owner for the exact logo files and hex codes in Step 1.

---

## PART C — DATA MODEL (Twenty App objects)

Conventions:
- Every object defined via the SDK gets a stable `universalIdentifier` (a UUID generated once and kept in a constants file; never change it).
- Money fields use Twenty's currency field (amount + currency code) **plus** a numeric `...Inr` field.
- `assignedTo` is a relation to workspace member where ownership matters.
- Number series are generated by the Hub, or by a logic function, using a `number_series` table in the Hub DB (atomic increment, per FY).
- 🔒 marks an **internal-only** field: never sent to the portal.

### C1. Extend standard objects
**Company** (add fields): `customerCode` (IC-CUST-00001), `country`, `state` (select of Indian states and UTs, shown when country = India), `city`, `gstin` (validated), `pan`, `companySize` (MICRO/SMALL/MEDIUM/LARGE), `billingAddress`, `shippingAddress`, `zohoContactId`, `customerSince`, `lifetimeRevenueInr`, `outstandingInr`, `primaryLeadSource` → LeadSource.
**Person** (add): `designation`, `whatsapp`, `isPrimaryContact`, `portalEmailVerified`.

### C2. Leads
| Object | Fields |
|---|---|
| **LeadSource** | name, slug, channel (WEBSITE / MARKETPLACE / PAID_ADS / ORGANIC / PHONE / CONSULTANT / REFERRAL / EMAIL / SOCIAL / WALK_IN / OTHER), isActive, costPerMonthInr 🔒 |
| **Consultant** | name, firm, phone, email, city, commissionPercent 🔒, isActive |
| **Service** | name, category (CERTIFICATION / CONSULTING / TESTING / REGISTRATION / OTHER), scheme (BIS_CRS, BIS_ISI, EPR_PLASTIC, EPR_EWASTE, EPR_BATTERY, LMPC, CDSCO, FSSAI, WPC, ISO, CE, REACH, ROHS, OTHER), defaultTimelineDays, renewalPeriodMonths, checklistTemplate → DocumentChecklistTemplate, zohoItemId, isActive |
| **Lead** | fullName*, phone* (E.164, default +91), email, companyName*, country* (default India), state* and city* (**required when country = India**), requestType (SERVICE / TESTING / BOTH), servicesInterested ↔ Service (many), productDescription, expectedTimeline, companySize, leadSource* → LeadSource, consultant → Consultant (required when channel = CONSULTANT), referredByCompany → Company, sourceDetail, utmSource, utmMedium, utmCampaign, utmTerm, utmContent, gclid, externalRef (IndiaMART query ID, call ID…), rawPayload 🔒 (JSON, Admin only), status (NEW / NEEDS_INFO / CONTACTED / QUALIFIED / QUOTED / WON / LOST / JUNK / DUPLICATE), lostReason, nextFollowUpAt, assignedTo, convertedCompany → Company, convertedPerson → Person, convertedOpportunity → Opportunity |

Seed LeadSources: Website (instacertify.com), IndiaMART, Google Ads, Google Search (Organic), Phone Call, Consultant, Customer Referral, Email, Social Media, Walk-in.

### C3. Quotations
| Object | Fields |
|---|---|
| **QuotationTemplate** | name, service → Service, category (SERVICE / TESTING / CERTIFICATE_ONLY / RENEWAL / MIXED), defaultCurrency, linesJson, scopeText, timelineText, inclusions, exclusions, paymentTerms, termsAndConditions, forceMajeure, validityDays, version, isActive, importedFrom |
| **Quotation** | quoteNumber (IC/QT/2026-27/0001), revision (0,1,2…), parentQuotation → Quotation, company*, contact* → Person, opportunity, lead, template, category, currency, showInrEquivalent, fxRateToInr, fxRateDate, subtotal, discountAmount, discountPercent, taxJson, total, totalInr, internalCostInr 🔒, marginInr 🔒, marginPercent 🔒, validUntil, status (DRAFT / PENDING_APPROVAL / APPROVED_INTERNAL / SENT / VIEWED / ACCEPTED / CHANGES_REQUESTED / REJECTED / EXPIRED / SUPERSEDED / CONVERTED), sentAt, viewedAt, acceptedAt, acceptedByName, acceptedByDesignation, acceptedByEmail, acceptedIp, customerRemarks, showLabName (default false), zohoEstimateId, zohoEstimateNumber, pdfFileUrl, qrVerifyCode |
| **QuotationLine** | quotation*, sortOrder, lineType (CONSULTING / GOVT_FEE / TESTING / CERTIFICATE / TRAVEL / OTHER), service, test → Test, standard → Standard, lab → Lab 🔒, labOffering → LabTestOffering 🔒, description, qty, numberOfSamples, testingTimelineDays, accreditationText, currency, unitPrice, taxRate, lineTotal, lineTotalInr, payTo (INSTACERTIFY / GOVT_PORTAL / LAB_DIRECT), includeInZohoPi, unitCost 🔒, costCurrency 🔒, costInr 🔒 |

Rules:
- Every quote PDF must show: scope, certification timeline, consulting cost, other costs (government fee, testing) with **who each is payable to**, terms and conditions, force majeure, validity, and a **unique scannable QR code**.
- Testing lines must show: test, standard, number of samples, lab accreditation (body and "ISO/IEC 17025 accredited"), and testing timeline. The **lab name is hidden unless `showLabName = true`**.
- Lab charges and consulting both count as Instacertify revenue in reports.
- **Certificate-only and renewal quotes** use simplified templates and stay fully editable.

### C4. Projects, files, vault, reminders
| Object | Fields |
|---|---|
| **Project** | projectNumber (IC/PRJ/2026-27/0001), type (CONSULTING / CERTIFICATION / TESTING / MIXED), parentProject, company*, quotation, service, status (NOT_STARTED / DOCS_PENDING / IN_PROGRESS / SUBMITTED / QUERY_RAISED / APPROVED / CERTIFICATE_ISSUED / COMPLETED / ON_HOLD / CANCELLED), owner, startDate, targetDate, completedDate, certificateNumber, certificateIssueDate, certificateExpiryDate, renewalDueDate, revenueInr, costInr 🔒, marginInr 🔒, progressPercent, customerProgressNote |
| **WorkLog** | project*, company (auto), date, user, activity (CALL / DOC_PREP / PORTAL_FILING / FOLLOW_UP / SITE_VISIT / LAB_COORDINATION / OTHER), notes, hours, customerVisible (default false), attachments |
| **CustomerFolder** | company*, project, name, parentFolder, systemKey |
| **CustomerFile** | company*, project, folder, category (CUSTOMER_UPLOAD / DELIVERABLE / CERTIFICATE / TEST_REPORT / QUOTATION / PI / INVOICE / CORRESPONDENCE / OTHER), fileUrl, fileName, version, sha256, uploadedByType (INTERNAL / CUSTOMER), uploadedBy, isFrozen, frozenBy, frozenAt, customerVisible (default false), expiryDate, notes |
| **Credential** 🔒 | company*, project, portalName, url, username, secretRef (pointer to an encrypted value in the Hub vault; **never the secret itself in Twenty**), notes, lastRotatedAt |
| **Reminder** | company*, project, type (RENEWAL / SURVEILLANCE / DOC_EXPIRY / PAYMENT / CUSTOM), dueDate, notifyDaysBefore (default 90,60,30,7), assignedTo, status (OPEN / DONE / SNOOZED / CANCELLED), notes |
| **CustomerRecord** | company*, project, title, type, notes, attachments: a catch-all to "map extra records to the customer" |

Auto folder tree per company (created on first need):
```
<CustomerCode – Company>/
  00 Credentials (vault – restricted)  01 Customer Uploads  02 Deliverables  03 Certificates
  04 Test Reports  05 Quotations & PIs  06 Invoices  07 Correspondence  08 Other Records
  <ProjectNumber – Service>/ (same subfolders)
```

### C5. Document library and collection
| Object | Fields |
|---|---|
| **DocumentChecklistTemplate** | name, service, itemsJson (each item: key, label, description, mandatory, acceptedFormats, maxSizeMb, sampleFileUrl, allowMultiple), isActive |
| **DocumentRequest** | company*, project, template, status (DRAFT / SENT / PARTIAL / SUBMITTED / UNDER_REVIEW / FROZEN / CANCELLED), itemsStateJson (per item: PENDING / UPLOADED / REUPLOAD_REQUIRED / ACCEPTED + note + fileIds), sentAt, expiresAt, frozenAt, frozenBy |

### C6. Testing
| Object | Fields |
|---|---|
| **Lab** | name, code, address, city, state, country, contactPerson, phone, email, accreditationBody (NABL / CNAS / DAKKS / A2LA / UKAS / OTHER), accreditationNumber, accreditationValidTill, accreditationCertUrl, scopeFileUrl, isBisRecognized, paymentTerms, avgTatDays, logisticsCostInr, rating (1–5), isActive. **The whole object is internal.** |
| **Standard** | code (e.g. "IS 13252 (Part 1)", "IEC 62368-1"), title, edition, scheme, productCategory |
| **Test** | name, standard → Standard, productCategory, description, defaultSampleQty |
| **LabTestOffering** 🔒 | lab*, test*, standard*, purchasePrice, currency, purchasePriceInr, tatDays, sampleQtyRequired, inAccreditedScope, validFrom, validTo, notes |
| **TestRequest (TRF)** | trfNumber (IC/TRF/2026-27/0001), project, company*, quotation, lab 🔒, recommendedLab 🔒, labChoiceReason 🔒, status (see D4), productName, brand, modelNumbers, seriesModels, ratings, productDescription, hsCode, manufacturerName, manufacturerAddress, factoryAddress, countryOfOrigin, sampleQty, standards ↔ Standard, testsJson (test, standard, qty; sellPrice and cost are 🔒), specialInstructions, filledByCustomer, customerSubmittedAt, internalCostInr 🔒, soldPriceInr 🔒, marginInr 🔒 |
| **Sample** | sampleCode (S-2026-000123), trackCode (random 10 chars, not guessable), trf*, company (auto), qty, conditionOnReceipt, photos, currentLocation (CUSTOMER / TRANSIT_TO_IC / IC_FACILITY / TRANSIT_TO_LAB / LAB / RETURNED / DISPOSED), inboundCourier, inboundAwb, outboundCourier, outboundAwb, labelPrintedAt |
| **SampleEvent** | sample, trf*, status, occurredAt, user, note, attachmentUrl, courier, awb, customerVisible. **Append-only.** |
| **TestReport** | trf*, company (auto), project, reportNumber, lab 🔒, draftFileUrl, finalFileUrl, issueDate, validTill, status (DRAFT / SHARED / APPROVED / CHANGES_REQUESTED / FINAL / UPLOADED), customerRemarks |

### C7. Finance mirror (read-only copies from Zoho)
**ZohoInvoice** (zohoInvoiceId, invoiceNumber, company, project, quotation, date, dueDate, currency, total, balance, totalInr, balanceInr, status, lastSyncedAt), **ZohoPayment** (zohoPaymentId, company, date, amount, currency, amountInr, invoiceNumbers), **ZohoEstimate** (zohoEstimateId, number, company, quotation, status, total, currency).

### C8. Hub database (Prisma, not in Twenty)
`number_series`, `integration_connection` (type, env, configJson encrypted, status, lastSyncAt, lastError), `oauth_token` (encrypted), `sync_cursor`, `fx_rate` (currency, rateToInr, weekStart, source, isManualOverride, setBy), `portal_token` (tokenHash, purpose, entityType, entityId, expiresAt, revokedAt, usedCount), `vault_secret` (AES-256-GCM ciphertext, iv, tag), `ingest_key` (sourceSlug, keyHash, hmacSecretEnc), `field_mapping` (sourceSlug, mappingJson), `webhook_inbox` (source, headers, body, receivedAt, processedAt, error), `audit_log`, `insight_connector`, `insight_metric` (connector, metric, date, value, dimensionsJson), `job_failure`.

---

## PART D — BEHAVIOUR SPECS

### D1. Roles and permissions
| Role | Access |
|---|---|
| **ADMIN** | Everything: settings, integrations, exports, the credentials vault, unfreezing, deleting with reason |
| **OPS_MANAGER** | View all; approve quotes that break the discount or margin rule; see costs and margins; manage Operations users; no integration settings |
| **SALES** | Leads, companies and quotes assigned to or created by them; create quotes from templates; see progress of projects from their won quotes; see costs while quoting if `SALES_CAN_SEE_COST=true` |
| **OPERATIONS** | Projects, TRFs, samples, reports, documents, work logs and reminders; view customer records; no quote price edits |

- A user can hold more than one role (e.g. Sales + Operations for a combined person).
- **Export to Excel:** Admin only, unless Admin grants a per-user export permission. Log every export.
- Enforce permissions with Twenty roles/permissions (`defineRole`), to the field level where the pinned version supports it. **Repeat the checks in the Hub** for every Hub endpoint.

### D2. Lead capture
- **Endpoint:** `POST /api/v1/leads/ingest/:sourceSlug`. Auth is `X-Ingest-Key`, or an HMAC-SHA256 `X-Signature` of the raw body. Rate-limited.
- **Pipeline:** save to `webhook_inbox` → apply the source's `field_mapping` → normalize (phone to E.164 via libphonenumber, trim, title-case names, look up country/state/city) → validate → **dedupe** → create or attach → auto-assign → notify. Respond `201 {leadId}` or `200 {duplicateOf}`.
- **Dedupe order:** normalized phone, then email (lowercase), then GSTIN. On a match, do not create a new Lead. Add a timeline note "New enquiry via <source>" to the existing Lead or Company and notify the owner.
- **Incomplete external leads** get status NEEDS_INFO, never rejected. **Manual entry** enforces the required fields, including state and city when the country is India.
- **Auto-assign:** a rule table (service/scheme/state → user), falling back to round-robin among active Sales users.
- **SLA:** if there is no activity within `LEAD_SLA_HOURS` working hours (Mon–Sat 09:30–18:30 IST), notify the assignee and the Ops Manager.

**Sources:**
- **instacertify.com:** server-side form posts to the ingest endpoint (never expose the key in browser JS). Provide a PHP and a Node snippet in `docs/API.md`. Also build a configurable "**Instacertify.com connector**" (base URL, API key, pull endpoint, schedule) to pull submissions if the website stores them.
- **IndiaMART:** Lead Manager CRM pull API using the CRM key. **Read IndiaMART's current official docs for the endpoint, allowed call frequency and time window before coding.** Store the cursor, map query ID, product and sender fields, and dedupe.
- **Google Ads:** lead-form webhook (key-verified). Capture gclid, campaign, ad group and keyword. "Google Search (Organic)" is assigned to website leads with a google referrer and no gclid.
- **Phone:** a 30-second quick-add in Twenty, plus a generic telephony webhook (caller number, call ID, recording URL).
- **Consultant / Referral:** manual, with the consultant or referring company required.
- **Add new source:** UI for permitted users. A webhook source automatically gets a slug, ingest key, HMAC secret and mapping editor with "send test payload".

**Lead conversion:** creates or links the Company, Person and Opportunity, copies the source, UTM data and consultant, and sets the Lead to WON or QUOTED as appropriate.

### D3. Customer portal and leak protection (release blocker)
- `apps/portal` calls **only** `hub /api/v1/portal/*`. It never holds a Twenty API key.
- Each endpoint returns an explicit allow-list DTO defined in `packages/shared/portal-dto.ts` with zod. **Never pass through whole records.**
- **Tokens:** 32+ random bytes, stored hashed, bound to one entity and one purpose (QUOTE_VIEW, DOC_UPLOAD, TRF_FILL, REPORT_REVIEW, TRACK), expiring and revocable. Optional email OTP for accepting quotes and downloading final reports (`PORTAL_OTP_REQUIRED`).
- **Forbidden in any portal response:** any 🔒 field, cost, purchase, margin, lab name or contact (unless `showLabName`), recommendedLab, internal notes, non-customerVisible work logs or events, `rawPayload`, other companies, internal staff emails or phones.
- **Leak test (CI, mandatory):** seed data with sentinel values (cost `987654.32`, lab name `SENTINEL-LAB-XYZ`, note `SENTINEL-NOTE`). An E2E test calls every portal endpoint and **fails if any sentinel or any forbidden key name appears** in any response body or rendered HTML.
- **Uploads:** type and size validation, ClamAV scan, private storage, signed URLs with a 15-minute expiry.

### D4. Status machines (put them in `packages/shared/status.ts`; enforce in the Hub and in logic functions)
**Quotation:** DRAFT → (PENDING_APPROVAL → APPROVED_INTERNAL) → SENT → VIEWED → ACCEPTED | CHANGES_REQUESTED | REJECTED | EXPIRED. Revising creates a new revision and marks the old one SUPERSEDED. ACCEPTED → CONVERTED once projects exist.
- Approval is needed when `discountPercent > DISCOUNT_APPROVAL_PERCENT` or `marginPercent < MIN_MARGIN_PERCENT`.

**TRF / sample tracking (in order):**
1. TRF_GENERATED
2. SAMPLE_DISPATCHED_BY_CUSTOMER (customer can enter courier + AWB on the portal)
3. SAMPLE_RECEIVED_AT_IC (condition, photos, qty check, print QR labels)
4. DISPATCHED_TO_LAB (courier + AWB, or hand delivery)
5. RECEIVED_AT_LAB
6. TESTING_STARTED
7. TESTING_IN_PROGRESS
8. DRAFT_AVAILABLE
9. DRAFT_SHARED_WITH_CUSTOMER
10. DRAFT_APPROVED_BY_CUSTOMER | DRAFT_CHANGES_REQUESTED (goes back to 8)
11. REPORT_PRINTED
12. REPORT_UPLOADED (auto-files to the customer folder `04 Test Reports` and maps to the Company)
13. CLOSED

Side states: ON_HOLD (reason required), SAMPLE_RETURNED, SAMPLE_DISPOSED, CANCELLED.
- Moving backward needs OPS_MANAGER+ and a reason.
- Every transition writes a SampleEvent.
- Each step has an expected duration (configurable). An overdue step alerts the owner.

**DocumentRequest:** DRAFT → SENT → PARTIAL → SUBMITTED → UNDER_REVIEW → FROZEN.
- An internal user can delete a wrong file and mark the item REUPLOAD_REQUIRED with a note. The customer sees the note and uploads again.
- FREEZE copies accepted files into the customer folder (`01 Customer Uploads/<Project>`) as frozen CustomerFiles and blocks further customer edits.
- Unfreezing is Admin only, with a reason.

### D5. Money and FX
- Use `packages/shared/money.ts` with decimal math (decimal.js). **No floating point for money.**
- **Weekly FX job:** every Monday 09:00 IST, fetch rates to INR for `FX_CURRENCIES` from `FX_PROVIDER` (default `frankfurter`, which serves ECB reference rates and is free; also support `manual` and one key-based provider). Store them in `fx_rate`.
- If the fetch fails, keep last week's rates, alert Admin and retry daily.
- **Admin FX screen:** history, manual override for the week (logged), and enabling currencies.
- A quote uses the current week's rate while in draft and **locks** the rate when sent. Ops Manager can edit the locked rate before sending.
- **Multi-currency quote:** each line has a currency, totals are grouped per currency, and the INR grand-total equivalent is optional on the PDF.
- **Tax:** a configurable GST engine. Domestic intra-state is CGST + SGST; inter-state is IGST; overseas customers are zero-rated (LUT), with a flag. Rates per line and nothing hard-coded beyond defaults. **Ask the owner to confirm the tax rules before Step 9.**

### D6. Lab recommendation
- **Input:** test + standard (and optionally a city or max TAT).
- **Candidates:** offerings where `isActive` lab, `validFrom ≤ today ≤ validTo`, and the lab's accreditation is not expired.
- **Landed cost INR** = purchasePriceInr (current FX) + lab.logisticsCostInr.
- Sort by accredited-in-scope first, then by landed cost, then by TAT. Mark the top one **Recommended**. Show the alternatives with price, TAT, accreditation, rating and BIS-recognized status.
- If the user picks a different lab, `labChoiceReason` is required. Store both `recommendedLab` and `lab`.
- **Excel import** of price lists (downloadable template with validation report), plus bulk update.

### D7. QR codes and thermal labels
- **Sample QR** encodes `https://track.instacertify.com/s/<trackCode>`:
  - A logged-in internal user (Hub session via Twenty SSO or a signed staff cookie; pick and document) gets redirected to the Sample/TRF record with quick buttons for the next allowed status.
  - A public visitor sees only: logo, sample code, product name, current step, last update date.
- **QR image:** error correction H, Instacertify logo in the centre, brand colours.
- **Label content:** logo, QR, sampleCode, trfNumber, product (truncated), "Sample n of N", received date.
- **Output:** (a) a PDF at the exact label size for browser printing; (b) raw **TSPL** and **ZPL** command strings for direct thermal printing.
  - Settings: language (TSPL/ZPL), DPI (203/300), width, height and gap in mm.
  - Defaults: **50×25 mm** label; also 58 mm and 80 mm roll width.
  - **Ask the owner for the printer model and label size before finalizing (Step 18).**
- QR codes also appear on Quotations, PIs, TRFs and Reports and resolve to `track.instacertify.com/v/<code>` verification pages that show non-sensitive authenticity info only.

### D8. Zoho Books
- **India data centre:** accounts `https://accounts.zoho.in`, API `https://www.zohoapis.in/books/v3`, with the data centre configurable. Self-client or server OAuth app, least-privilege scopes, refresh token encrypted.
- **Rate limit:** a throttled queue (≤ 80 requests/min per org) with backoff on 429. Check the current Zoho limits in their docs.
- **Push contact:** match by `zohoContactId`, then GSTIN, then email; otherwise create. Map addresses, GST treatment, place of supply, currency and contact persons.
- **Push PI:** on quote acceptance (auto if `ZOHO_AUTO_PUSH_PI=true`, else a button), create a Zoho **Estimate** used as the Proforma Invoice.
  - Include only lines with `includeInZohoPi=true` (payTo = INSTACERTIFY).
  - Map items via `Service.zohoItemId`. A mapping screen blocks the push if any are unmapped.
  - Carry currency and exchange rate. Reference number = quoteNumber + revision. Idempotency key = quotationId + revision.
  - **Confirm with the owner in Step 12 whether they use Estimate or Sales Order as the PI.**
- **Pull:** every 30 minutes, fetch invoices, customer payments, credit notes and estimates changed since the cursor (`last_modified_time`). Upsert into the mirrors, link by `zohoContactId` and reference number, then update `Company.outstandingInr` and `lifetimeRevenueInr`. Nightly reconciliation covers the last 90 days.
- Zoho is the accounting master: the CRM never edits invoices.

### D9. Dashboards
Use INR and the Indian FY.
- **Sales:** quotes by status and value, win rate, average days to accept, pipeline by stage, invoiced MTD/QTD/FY versus last FY (by service, sales user and source).
- **Receivables:** total outstanding, ageing (0–30, 31–60, 61–90, 90+), top 10 debtors, overdue list with "send reminder" (email template), and expected collections this month.
- **Testing margin:** sold vs purchase per TRF, lab, test and month; average margin %.
- **Lead source ROI:** leads → qualified → quoted → won → revenue per source and per consultant, and cost per lead.
- **Operations:** TRFs by step (Kanban), overdue steps, projects by status, renewals due in 30/60/90 days.
- **Personal home:** "Good morning, <name>" with my open tasks, my follow-ups due, my quotes awaiting the customer, and my overdue items.
- **Insights:** social and custom connector metrics.

Build these with Twenty's native dashboards and charts where the pinned version supports them. Otherwise use Hub-served pages embedded in Twenty via front components, per the docs.

### D10. Insights and future connectors
- **Zoho Social:** first check Zoho's official developer docs to see whether an analytics API is available for the account's plan. If it is, build an OAuth connector that pulls page and post metrics daily. If not, build a **scheduled import of Zoho Social report exports** (CSV/XLSX upload screen) into `insight_metric`. Report which path you took.
- **Generic insight connector builder (no-code, Admin UI):**
  - name, baseUrl, auth type (NONE / API_KEY_HEADER / API_KEY_QUERY / BEARER / BASIC / OAUTH2_CLIENT_CREDENTIALS), and encrypted secrets
  - endpoints with method, path, params, cron schedule, pagination type, and a **JSONPath mapping** to metric, date, value and dimensions
  - "Test connection" and "Preview mapping" buttons
- **HRMS (placeholder only):** a connector type with config fields; an interface `syncEmployees()`, `getAttendance()`, `getLeaves()` that returns NOT_CONFIGURED; a mapping table `workspaceMemberId ↔ hrmsEmployeeId`; and a key-protected webhook `/api/v1/hrms/webhook` that stores payloads only. WorkLog hours should be exportable for future payroll.

### D11. Importing from the old system (ERPNext at https://next.instacertify.com)
- Script: `apps/hub/scripts/import-erpnext.ts`.
- **Auth:** use `ERPNEXT_API_KEY` / `ERPNEXT_API_SECRET` of a **read-only** API user (the owner will create one).
- **Read via the Frappe REST API** `/api/resource/<DocType>`: Customer, Contact, Address, Quotation, Quotation Item, Item, Terms and Conditions, Print Format, and any custom doctypes of the `instacertify` app (list them first via `/api/resource/DocType?filters=[["module","like","%Instacertify%"]]` or similar).
- **`--dry-run` first:** writes `import-report.md` with counts, duplicates and unmapped fields. The owner approves before the real run.
- Create QuotationTemplates (deduplicated per service), Companies and Persons (dedupe by GSTIN/email/phone), and keep `importedFrom` on every record.
- Study the old Print Formats and **reproduce their structure and wording** in the new quote PDF, restyled in Instacertify branding. Show the owner 3 sample PDFs for sign-off.

### D12. Non-functional
- **Performance:** list views under 1 s at 10k records; PDF under 3 s.
- **Backups:** nightly `pg_dump` (Twenty DB + Hub DB) plus storage sync off-server, keeping 30 daily and 12 monthly. Document and run a **restore test**.
- **Monitoring:** `/health` for each service, an uptime check, job failure emails to Admin, and disk alerts.
- **Security:** HTTPS only, strict CORS, Helmet, rate limits on public endpoints, dependency audit in CI, 2FA if supported by the pinned Twenty version.
- **India formatting:** ₹ with lakh/crore grouping, dates as DD-MMM-YYYY, IST timezone everywhere.

---

## PART E — HOW TO REPORT AFTER EVERY STEP

End every step with this block:
```
## Step XX report
What I built: (plain English, 3–6 bullets)
Files changed: (list)
How Nikhil tests it: (numbered click-by-click steps with URLs and test data)
Tests added: (list) — CI status: green/red
Decisions made: (also appended to docs/DECISIONS.md)
Questions for Nikhil: (if any)
Next step: Step YY
```
**STOP after the report. Do not start the next step until told "Proceed to Step YY".**

---

## PART F — BUILD STEPS (do them strictly in order)

### Stage 1: Foundation
**Step 1. Repo and tooling.** Create the repo layout (B2), workspaces, TypeScript strict mode, ESLint and Prettier, `packages/shared` (brand, money, status, portal-dto stubs), `.env.example` (Part G), `.gitignore`, the `.cursor/rules/instacertify.mdc` file (Part H), `docs/DECISIONS.md` (with pinned versions) and the CI workflow (lint, typecheck, test).
*Ask the owner for:* logo files (SVG/PNG) and brand hex codes.
*Accept:* `yarn install && yarn lint && yarn typecheck && yarn test` all pass in CI.

**Step 2. Local Twenty.** Write `infra/docker-compose.dev.yml` running the official Twenty image (pinned tag; worker included; `NODE_ENV=development` so the app dev-sync works), Postgres, Redis, MinIO and ClamAV. Write `docs/RUNBOOK.md` with the start/stop commands. Seed the admin from env (`SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`) using the supported method from the Twenty docs. The script must be idempotent.
*Accept:* `http://localhost:3000` opens and `nikhil@instacertify.com` can log in.

**Step 3. Twenty App scaffold.** In `apps/twenty-app`, run `npx create-twenty-app@latest`, connect it to the local server, do the first sync, and add `yarn twenty dev --once` to CI (or the current equivalent from the docs). Create `src/constants/universal-identifiers.ts`.
*Accept:* the app shows in Twenty settings; the CI sync step passes against an ephemeral Twenty in CI (or is documented as a manual step if not possible).

**Step 4. Hub and portal skeletons.** Set up the NestJS Hub with Prisma (Hub DB schema C8), BullMQ, config validation (zod), a structured logger, `/health`, an audit-log service, a Twenty API client (typed, using an API key from env) and an encryption service (AES-256-GCM with `VAULT_KEY`). Set up the Next.js portal with branded layout and a 404 page. Add both to docker-compose.dev.
*Accept:* both health endpoints are green; unit tests cover the encryption round-trip and the audit log write.

**Step 5. Staging server.** Write `infra/docker-compose.staging.yml`, the reverse proxy config, Cloudflare DNS notes, and a deploy script (git pull on a tag, migrate, app deploy to the staging Twenty, restart). Write a backup script and schedule it.
*Accept:* `staging-crm.instacertify.com` login works and staging Hub health is green.

### Stage 2: Customers and leads
**Step 6. Roles and core objects.** Create the roles (D1), the Company/Person extensions (C1), LeadSource, Consultant, Service (C2) and seed data (lead sources, services list; ask the owner for the services list with categories and schemes).
*Accept:* each role logs in and sees only what it should (E2E per role).

**Step 7. Lead object and manual entry.** Build the Lead object, views (My Leads, New Today, Follow-ups Due, Kanban by status, By Source), conditional validation for India state/city, lead conversion, and the follow-up reminders and SLA job.
*Accept:* manual lead creation enforces the rules, conversion works, and the SLA alert fires in a test.

**Step 8. Lead ingest and sources.** Build the ingest endpoint, keys/HMAC, field mapping UI, dedupe, auto-assign rules, add-new-source UI, website snippet in `docs/API.md`, IndiaMART pull job, Google Ads webhook, telephony webhook and Instacertify.com connector config.
*Accept:* curl tests in `docs/TEST_GUIDE.md` work; a duplicate phone doesn't create a new lead; an IndiaMART mock run imports leads once (idempotent).

### Stage 3: Quotations
**Step 9. Catalog and templates.** Build QuotationTemplate, the template editor UI (front component or Hub page embedded per the docs), versioning, and "Save quote as template".
*Ask the owner:* GST rules (D5) and default T&C / force majeure text (or take them from the import).
*Accept:* create, edit and version templates; old quotes are unaffected by template edits.

**Step 10. ERPNext import.** Implement D11 and run the dry-run on staging. Show the report to the owner, run the real import after approval, and produce 3 sample PDFs in the old structure.
*Accept:* the owner approves the import report and sample layouts.

**Step 11. Quotation builder and FX.** Build Quotation and QuotationLine, the builder UI (template picker, lines, per-line currency, live internal cost/margin panel), the numbering per FY, revisions, the approval rule, the weekly FX job and Admin FX screen, and the branded PDF with QR (HTML template → Playwright/Chromium PDF in the Hub).
*Accept:* a USD quote with a consulting line in INR and a testing line in USD shows correct grouped totals and INR equivalent; the PDF shows no cost or lab name.

**Step 12. Share and approval portal.** Build "Send quote" (email + WhatsApp text), portal page `/q/<token>`, view tracking, Accept (name, designation, email, T&C checkbox, optional OTP), Request Changes / Reject with remarks, notifications to the owner and Admin, and confirmation email to the customer. **Add the leak test now and keep it forever.**
*Accept:* the full customer flow works on staging; the leak test is green.

### Stage 4: Finance
**Step 13. Zoho connection and contacts.** OAuth connect screen (India DC), token storage, throttled client, contact match/create, and the Service ↔ Zoho item mapping screen.
*Ask the owner:* Estimate or Sales Order as the PI; the Zoho test org details.
*Accept:* connecting to the test org works; a contact push is idempotent.

**Step 14. PI push and sync back.** On acceptance, push the PI as described in D8. Build the pull jobs (invoices, payments, credit notes, estimates), mirrors, Company rollups and nightly reconciliation.
*Accept:* the accepted quote creates the PI in the Zoho test org with correct currency and taxes; a payment recorded in Zoho appears on the Company within 30 minutes.

**Step 15. Sales and receivables dashboards.** Build the D9 Sales and Receivables dashboards and the overdue reminder email.
*Accept:* numbers match a manual check against Zoho for 5 sample customers.

### Stage 5: Projects and documents
**Step 16. Projects from accepted quotes.** Auto-create the Project(s) (parent plus testing children for mixed quotes), WorkLog, progress, customer-visible progress note, and the Company 360° layout (Part I).
*Accept:* accepting a mixed quote creates the right projects, all linked to the Company.

**Step 17. Drive, vault, document library and reminders.** Build the auto folder tree, CustomerFile upload/download (signed URLs), Credential vault (reveal logged, restricted), DocumentChecklistTemplate editor, DocumentRequest portal `/d/<token>` with delete, re-upload and freeze, Reminder engine (renewals from `certificateExpiryDate`, daily job, notifications) and CustomerRecord (extra records).
*Accept:* the full document flow including the re-upload request and freeze; a renewal reminder is generated; the leak test is still green.

### Stage 6: Testing
**Step 18. Lab library and recommendation.** Build Lab, Standard, Test and LabTestOffering, Excel import with template and validation report, and the recommendation engine (D6) used inside the quote builder.
*Ask the owner:* the existing lab price data file (the BIS lab database), the printer model and label size.
*Accept:* the same test at 3 labs shows the correct Recommended lab; choosing another requires a reason.

**Step 19. TRF.** Create TRFs from the project/quote, the customer TRF link `/t/<token>` (product fields only), the internal TRF PDF and the lab-facing TRF PDF (no sell price).
*Accept:* the customer fills the TRF without seeing labs or prices (leak test extended).

**Step 20. Samples, QR labels and tracking.** Build the full D4 tracking machine, SampleEvents, quick-advance from a QR scan, public track page, label PDF + TSPL + ZPL with printer settings, batch and reprint logging, TRF Kanban and overdue alerts.
*Accept:* scanning a printed label as staff advances the status; the public page shows only the safe fields.

**Step 21. Reports and margin.** Build draft report share and customer approval (`/r/<token>`), final upload, auto-mapping to the Company folder and timeline, and the Testing margin dashboard.
*Accept:* the full TRF lifecycle from generation to closed on staging; margin figures are correct.

### Stage 7: Insights and connectors
**Step 22. Zoho Social and the generic connector builder.** Implement D10 and the Insights dashboard.
*Accept:* a generic connector against a public test API shows a metric on the dashboard.

**Step 23. HRMS placeholder and lead source ROI.** Build the HRMS connector stub and webhook, the Lead source ROI dashboard, Operations dashboard and personal home dashboard.
*Accept:* the dashboards render with seeded data.

### Stage 8: Go-live
**Step 24. Hardening.** Permission audit per role (automated), leak test review, rate limits, security headers, a load test at 10k records, backup restore test, monitoring alerts and the full Playwright regression suite.
*Accept:* all green; the restore test is documented.

**Step 25. Production.** Production compose, deploy the Twenty app to production (via the SDK's deploy command), production Zoho connection, final ERPNext data migration, user creation and training notes in `RUNBOOK.md`.
*Accept:* the owner signs off and go-live is complete.

---

## PART G — `.env.example` (create in Step 1, placeholders only)
```
APP_ENV=dev
TZ=Asia/Kolkata
SEED_ADMIN_EMAIL=nikhil@instacertify.com
SEED_ADMIN_PASSWORD=
TWENTY_SERVER_URL=http://localhost:3000
TWENTY_API_KEY=
TWENTY_IMAGE_TAG=
HUB_URL=http://localhost:4000
PORTAL_URL=http://localhost:3100
TRACK_URL=http://localhost:4000
HUB_DATABASE_URL=
REDIS_URL=redis://localhost:6379
VAULT_KEY=
S3_ENDPOINT=
S3_BUCKET=
S3_ACCESS_KEY=
S3_SECRET_KEY=
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
EMAIL_FROM=crm@instacertify.com
DISCOUNT_APPROVAL_PERCENT=10
MIN_MARGIN_PERCENT=15
DEFAULT_TESTING_MARKUP=1.35
LEAD_SLA_HOURS=4
SALES_CAN_SEE_COST=true
PORTAL_OTP_REQUIRED=false
ZOHO_AUTO_PUSH_PI=false
FX_PROVIDER=frankfurter
FX_API_KEY=
FX_CURRENCIES=USD,EUR,GBP,AED,CNY,VND,JPY,SGD
ZOHO_DC=in
ZOHO_ACCOUNTS_URL=https://accounts.zoho.in
ZOHO_BOOKS_API=https://www.zohoapis.in/books/v3
ZOHO_CLIENT_ID=
ZOHO_CLIENT_SECRET=
ZOHO_REDIRECT_URI=
ZOHO_ORG_ID=
ZOHO_SOCIAL_CLIENT_ID=
ZOHO_SOCIAL_CLIENT_SECRET=
INDIAMART_CRM_KEY=
INSTACERTIFY_WEBSITE_API_URL=
INSTACERTIFY_WEBSITE_API_KEY=
ERPNEXT_URL=https://next.instacertify.com
ERPNEXT_API_KEY=
ERPNEXT_API_SECRET=
```

## PART H — `.cursor/rules/instacertify.mdc` (create in Step 1)
```
---
description: Always-on rules for Instacertify CRM
alwaysApply: true
---
- Source of truth: docs/MASTER_INSTRUCTIONS.md. Do only the current step; then report (Part E) and STOP.
- Never fork or edit Twenty source. Customize only via apps/twenty-app (Twenty SDK), apps/hub, apps/portal.
- Read https://docs.twenty.com/llms.txt and the relevant pages before using any Twenty SDK/API feature. Never guess.
- Pinned versions only. Record decisions in docs/DECISIONS.md.
- Separate dev/staging/prod. Never use the production Zoho org outside production.
- All schema changes versioned (Twenty App definitions / Prisma migrations). No manual DB edits.
- Tests for every change; CI green; the portal leak test must always pass.
- No secrets in code, tests, logs or commits. Admin = nikhil@instacertify.com, password only from SEED_ADMIN_PASSWORD in .env.
- Portal → Hub /api/v1/portal/* only, allow-list DTOs. Never expose 🔒 fields (costs, purchase price, margin, lab, internal notes).
- INR primary; decimal money math; FY April–March numbering; IST timezone.
- Every record links to a Company. Audit-log all changes, shares, freezes, exports, credential reveals.
- Unclear business rule → ask Nikhil. Don't invent.
```

## PART I — Company 360° page (Step 16)
Sections or tabs on every Company:
- Overview: codes, GSTIN, owner, source, outstanding ₹, lifetime revenue ₹
- Contacts
- Leads and enquiries
- Quotations (all revisions + PDFs)
- Projects (progress)
- TRFs and samples (current step)
- Test reports
- Files (folder tree)
- Credentials 🔒
- Document requests
- Invoices and payments (Zoho mirror)
- Reminders and renewals
- Work logs
- Other records
- Full timeline

Use Twenty record page layouts and relation widgets per the pinned version's docs.

---

## PART J — DEFINITION OF DONE (every step)
- [ ] Only the current step was implemented
- [ ] Works on local and staging
- [ ] Tests added and CI green, with the leak test green
- [ ] Schema changes versioned
- [ ] No secrets in the diff
- [ ] Audit logging in place for new actions
- [ ] Docs updated (DECISIONS, RUNBOOK, API, TEST_GUIDE)
- [ ] Step report (Part E) delivered, then STOP
