# Instacertify CRM — Build Brief for the Coding Agent

> Superseded by `docs/MASTER_INSTRUCTIONS.md`. Follow that file. The folder names below are the earlier ones (`apps/twenty-app`, `apps/hub`, `apps/portal`).

> **Put this file at `docs/BUILD_BRIEF.md` in the repo.** Read it fully before writing any code.
> Work **one phase at a time** (Section 12). Do not start a phase until the previous phase's acceptance tests pass and the owner has signed off.

---

## 0. Who you are and how you work

You are the senior full-stack engineer building the **Instacertify CRM** on top of **Twenty** (open-source CRM, `https://github.com/twentyhq/twenty`). Instacertify Labs Pvt Ltd (Noida, India) is a certification and compliance consultancy: BIS, EPR, REACH, RoHS, LMPC, CDSCO, FSSAI, WPC, ISO, CE and more. It sells **consulting/certification projects** and **testing** that is carried out at third-party ISO/IEC 17025-accredited partner labs.

The owner (Nikhil) is not a developer. Explain in plain words what you changed, what to test, and how to test it at the end of every task.

### 0.1 Strict rules. Never break these.

1. **Do not modify Twenty core.** Make no edits inside `packages/twenty-server`, `packages/twenty-front`, or any other upstream package unless the owner approves a specific patch in writing. Add business logic through:
   - a **Twenty App** (built with `twenty-sdk` / `create-twenty-app`) for custom objects, fields, views, workflows and logic functions; and
   - the **Instacertify Hub**, a separate NestJS service in `apps/instacertify-hub`, for integrations, the customer portal, PDFs, QR codes, the FX job and sync jobs.
   This keeps Twenty upgradable.
2. **Pin to the latest stable Twenty release tag**, never `main`. Before Phase 0, check the GitHub releases page and record the tag in `docs/DECISIONS.md`. Twenty's APIs and SDK change quickly, so read the current docs at `docs.twenty.com` before you use any SDK, metadata or API feature. **Do not rely on memory.**
3. **Keep three environments separate:** `dev` (local), `staging`, `production`. Each has its own DB, Redis, storage bucket, `.env` and Zoho connection. Use the Zoho **sandbox or a test org** on dev and staging.
4. **One feature per branch and per PR.** Use small commits with clear messages, and never mix phases.
5. **Every schema change goes through a migration or an App metadata version.** No manual DB edits.
6. **Automated tests come before any deploy.** That means unit tests for business logic, integration tests for every external API (with mocked HTTP), and Playwright E2E for the main flows. CI must be green before merge.
7. **Secrets live only in `.env`** (gitignored) or the server secret store. Never put a password, API key or token in code, seeds, tests, commits, logs or this brief. Use `.env.example` with placeholders.
8. **The customer must never see internal data.** This covers purchase price, lab name (unless deliberately shown), lab cost, margin, internal notes, other customers and internal users' details. Section 9 has the enforcement rules, and they are mandatory.
9. **Primary currency is INR.** Every money amount is stored with its currency and with an INR equivalent at the locked rate.
10. **Everything maps to a Company (customer).** Leads, quotes, projects, TRFs, samples, reports, documents, invoices, credentials, work logs, reminders: no orphan records. The Company page must show the full history.
11. **Audit everything.** Record who did what and when for create, update, delete, status change, share, freeze, download and credential view.
12. If something in this brief is ambiguous, **ask the owner before building**. Do not invent business rules.

### 0.2 Admin account

- Seed the first workspace admin from env: `SEED_ADMIN_EMAIL=nikhil@instacertify.com`, `SEED_ADMIN_PASSWORD=<from .env>`.
- The seed script reads both values from env, creates the admin with the **Admin** role, and is idempotent (it never duplicates and never overwrites a changed password).
- Never write the password in any file except the local `.env`.

---

## 1. Architecture

```
                         ┌───────────────────────────────┐
  instacertify.com ─────▶│                               │
  IndiaMART (pull) ─────▶│   Instacertify Hub (NestJS)   │──▶ Zoho Books API (India DC)
  Google Ads webhook ───▶│   apps/instacertify-hub       │──▶ Zoho Social / custom insight APIs
  IVR / phone webhook ──▶│   - lead ingest + dedupe      │──▶ HRMS (future)
                         │   - quotes PDF + share links  │──▶ FX rate provider (weekly)
                         │   - customer portal API       │──▶ ERPNext (one-time import)
                         │   - QR/labels, tracking       │
                         │   - sync jobs (BullMQ)        │
                         └──────────────┬────────────────┘
                                        │ Twenty REST/GraphQL API (API key)
                         ┌──────────────▼────────────────┐
  Internal users ───────▶│ Twenty (pinned release)       │
  crm.instacertify.com   │ + "instacertify" Twenty App   │
                         │   custom objects/views/flows  │
                         └──────────────┬────────────────┘
                              Postgres · Redis · S3-compatible storage

  Customers ───────────▶ portal.instacertify.com  (Next.js, apps/customer-portal)
                         talks ONLY to Hub portal API, never to Twenty
```

- **Repo layout** (monorepo fork of Twenty):
  - `packages/*`: upstream Twenty, untouched
  - `apps/instacertify-twenty-app/`: Twenty App (objects, fields, views, workflows, logic functions)
  - `apps/instacertify-hub/`: NestJS service, with its own Postgres schema `hub` for integration config, sync state, tokens, FX, audit and portal tokens
  - `apps/customer-portal/`: Next.js customer-facing pages (quote view and accept, TRF form, document upload, tracking page)
  - `infra/`: docker-compose for dev, staging and prod; backup scripts; Cloudflare notes
  - `docs/`: this brief, `DECISIONS.md`, `RUNBOOK.md`, `API.md`
- **Hosting:** Hostinger VPS with Docker Compose, behind Cloudflare. Subdomains: `crm.`, `hub.` (API), `portal.`, `track.` (QR landing), with matching `staging-*` subdomains.
- **Storage:** S3-compatible (Cloudflare R2 or MinIO on the VPS) for Twenty and Hub files. Keep it private, serve files only through signed URLs, and keep separate buckets per environment.
- **Jobs:** Use BullMQ on Redis (Twenty already runs Redis; give the Hub its own queue prefix). Every job is idempotent, retries with backoff, and moves to a dead-letter queue that is visible in an admin screen.
- **Branding:** Instacertify blue and orange, colourful and dashboard-led, not bland. Apply it to the portal, PDFs, QR labels and emails. Twenty's own UI keeps its theme; do not restyle core.

---

## 2. Roles and permissions

| Role | Can do |
|---|---|
| **Admin** | Everything, including integration settings, all exports to Excel, credentials vault, and deleting frozen records (with reason) |
| **Ops Manager** | View everything; approve quotes above the discount threshold; assign Ops users; see costs and margins; no integration settings |
| **Sales** | Leads/quotes/companies **assigned to or created by them**; create quotes from templates; see the progress of projects they closed; see lab costs when building a quote (configurable flag `SALES_CAN_SEE_COST`, default **true**) |
| **Operations** | Projects, TRFs, samples, reports, documents, work logs, renewals; see customer records; no quote pricing edits |

- Use Twenty's built-in roles and object/field permissions where the pinned version supports them. **Also enforce the same rules in the Hub** for anything the Hub exposes.
- **Export** to Excel/CSV: Admin always. Other roles only with a per-user `canExport` permission granted by Admin. Log every export.
- **Credentials vault:** visible only to Admin plus users explicitly granted access for that company. Log every reveal.

---

## 3. Data model (Twenty custom objects and fields)

Create these with the Twenty App, and use the exact API names. Each object gets an owner (`assignedTo` → workspace member) where it makes sense, plus audit timestamps. Money fields use Twenty's currency field type (amount + currency code) **plus** a numeric `amountInr` field.

### 3.1 Customer core (extend standard objects)
**Company** (standard) — add: `customerCode` (auto, `IC-CUST-00001`), `country`, `state` (Indian states dropdown when country = India), `city`, `gstin` (validated format), `pan`, `companySize` (Micro/Small/Medium/Large), `billingAddress`, `shippingAddress`, `zohoContactId`, `customerSince`, `lifetimeRevenueInr` (rollup), `outstandingInr` (from Zoho sync), `tags`.
**Person** (standard) — add: `designation`, `whatsapp`, `isPrimaryContact`, `portalAccessEnabled`.

### 3.2 Leads
**LeadSource**: `name`, `channel` (Website / Marketplace / Paid Ads / Organic / Phone / Consultant / Referral / Email / Social / Walk-in / Other), `isActive`, `ingestKey` (for webhook sources; stored hashed in Hub), `costPerMonthInr` (optional, for ROI).
Seed: Website (instacertify.com), IndiaMART, Google Ads, Google Search (organic), Phone Call, Consultant, Customer Referral, Email, Social Media, Walk-in. **Users with permission can add new sources from the UI.**

**Consultant**: `name`, `firm`, `phone`, `email`, `city`, `commissionPercent`, `isActive`.

**Lead**: `fullName`*, `phone`* (stored E.164; default country code +91), `email`, `companyName`*, `country`* (default India), `state` and `city` (**both required when country = India**), `servicesInterested` (multi-relation → Service), `requestType` (Service / Testing / Both), `productDescription`, `expectedTimeline`, `companySize`, `leadSource`* → LeadSource, `consultant` → Consultant (required if source channel = Consultant), `referredByCompany` → Company, `sourceDetail` (campaign, keyword, IndiaMART query ID, call ID), `utmSource/Medium/Campaign/Term/Content`, `gclid`, `rawPayload` (JSON, Admin-only), `status` (New → Contacted → Qualified → Quoted → Won / Lost / Junk / Duplicate), `lostReason`, `nextFollowUpAt`, `assignedTo`, `convertedCompany`, `convertedPerson`, `convertedOpportunity`.
- **Dedupe:** match on normalized phone, then email, then GSTIN. A duplicate is attached to the existing lead/company as a new "enquiry" activity, the owner is notified, and no second lead is created.
- **Convert lead** creates or links the Company, Person and Opportunity and carries the source through, so ROI reporting works end to end.

### 3.3 Catalog
**Service**: `name`, `category` (Certification / Consulting / Testing / Registration / Other), `scheme` (BIS-CRS, BIS-ISI, EPR-Plastic, EPR-E-waste, EPR-Battery, LMPC, CDSCO, FSSAI, WPC, ISO, CE, REACH, RoHS, …), `defaultTimelineDays`, `renewalPeriodMonths` (null if none), `documentChecklistTemplate` → DocumentChecklistTemplate, `zohoItemId` (for PI push), `isActive`.

### 3.4 Quotations
**QuotationTemplate** (the editable quote library): `name`, `service`, `category` (Service / Testing / Certificate-only / Renewal), `currencyDefault`, `lines` (JSON array of template lines), `timelineText`, `scopeText`, `inclusions`, `exclusions`, `paymentTerms`, `termsAndConditions`, `forceMajeure`, `validityDays`, `version`, `isActive`, `importedFrom` (e.g. `erpnext:QTN-0001`).
- Any finalized quote can be "**Save as template**".
- Templates are versioned, so editing one never changes quotes already issued.

**Quotation**: `quoteNumber` (auto, `IC/QT/2026-27/0001`, Indian FY April–March), `revision` (R0, R1…), `parentQuotation`, `company`*, `contact`*, `opportunity`, `lead`, `template`, `category`, `currency` (INR default; USD, EUR, GBP, AED, CNY, VND and more from a currency list), `fxRateToInr` (**locked at issue**; editable by Ops Manager before sending), `fxRateDate`, `subtotal`, `discount`, `taxBreakup` (GST: CGST+SGST or IGST by place of supply; export of services zero-rated under LUT. Make tax rules configurable, not hard-coded), `total`, `totalInr`, `internalCostInr` (sum of line costs), `marginInr`, `marginPercent`, `validUntil`, `status` (Draft → Pending Internal Approval → Approved Internally → Sent → Viewed → Accepted / Changes Requested / Rejected / Expired → Converted), `shareToken` (Hub-managed), `sentAt`, `viewedAt`, `acceptedAt`, `acceptedByName`, `acceptedByEmail`, `acceptedIp`, `customerRemarks`, `zohoEstimateId`, `zohoEstimateNumber`, `pdfFile`.

**QuotationLine**: `quotation`, `sortOrder`, `lineType` (Consulting / Govt Fee / Testing / Certificate / Travel / Other), `service`, `test` → Test, `standard` → Standard, `lab` → Lab (**internal**), `description`, `qty`, `numberOfSamples`, `unitPrice`, `taxRate`, `payTo` (Instacertify / Government Portal / Lab Direct), `includeInZohoPi` (default true when payTo = Instacertify), **internal only:** `unitCost`, `costCurrency`, `costInr`, `labOfferingRef`.
- Testing lines must show: test name, standard, number of samples, lab accreditation (body + "ISO/IEC 17025 accredited"), and testing timeline. **The lab name is hidden from the customer by default** (per-quote toggle `showLabName`).
- Every quote PDF carries the timeline, consulting cost, other costs (govt fee, testing) with who each is payable to, terms and conditions, force majeure, and a **unique scannable QR code/barcode** that resolves to the quote's verification page.

**Approval rule:** if `discount > DISCOUNT_APPROVAL_PERCENT` (env, default 10%) or `marginPercent < MIN_MARGIN_PERCENT` (env), the quote goes to Pending Internal Approval and Ops Manager or Admin must approve it before it can be sent.

### 3.5 Projects
**Project**: `projectNumber` (`IC/PRJ/2026-27/0001`), `type` (Consulting / Certification / Testing / Mixed), `company`*, `quotation`, `service`, `status` (Not Started → Documents Pending → In Progress → Submitted to Authority → Query Raised → Approved / Certificate Issued → Completed / On Hold / Cancelled), `owner`, `startDate`, `targetDate`, `completedDate`, `certificateNumber`, `certificateIssueDate`, `certificateExpiryDate`, `renewalDueDate` (auto = expiry − lead time), `revenueInr`, `costInr`, `marginInr`, `portalProgressVisible` (bool).
A Mixed quote creates one parent Project plus child Testing project(s).

**WorkLog** (what was done on a project): `project`, `date`, `user`, `activity` (Call / Document Prep / Portal Filing / Follow-up / Site Visit / Lab Coordination / Other), `notes`, `hours`, `customerVisible` (default false), `attachments`.

**Reminder**: `company`, `project`, `type` (Renewal / Surveillance / Document Expiry / Payment / Custom), `dueDate`, `notifyDaysBefore` (default `[90,60,30,7]`), `assignedTo`, `status`, `channel` (in-app + email). A daily job creates tasks and notifications. Renewal reminders are created automatically from `certificateExpiryDate`.

### 3.6 Customer files ("drive")
**CustomerFolder** and **CustomerFile**: a Drive-like tree per company, auto-created:
```
<Customer Code – Company Name>/
  00 Credentials (vault – restricted)
  01 Customer Uploads
  02 Deliverables
  03 Certificates
  04 Test Reports
  05 Quotations & PIs
  06 Invoices
  07 Correspondence
  <Project Number – Service>/ (same subfolders per project)
```
CustomerFile fields: `company`, `project`, `folder`, `category`, `file`, `version`, `uploadedBy` (internal user or "Customer via link"), `source` (internal / portal / sync), `isFrozen`, `frozenBy`, `frozenAt`, `customerVisible` (default false), `checksumSha256`, `expiryDate` (for documents that expire). Users can also map extra records or files to a customer manually (record type "Other Record").

**Credential** (vault): `company`, `portalName` (BIS Manak Online, CDSCO SUGAM, EPR portal, WPC Saral Sanchar…), `url`, `username`, `secretEncrypted` (AES-256-GCM in Hub with key from env `VAULT_KEY`; never stored in plain text), `notes`, `lastRotatedAt`. Show it masked; every reveal is logged.

### 3.7 Document library and customer collection
**DocumentChecklistTemplate**: `name`, `service`, `items` (JSON: `key`, `label`, `description`, `mandatory`, `acceptedFormats`, `maxSizeMb`, `sampleFileUrl`, `multiple`).
**DocumentRequest**: `company`, `project`, `template`, `token` (Hub), `expiresAt`, `status` (Sent → Partially Submitted → Submitted → Under Review → Frozen), `items` (status per item: Pending / Uploaded / Rejected – Reupload / Accepted), `rejectionNotes`.
- The internal user sends the link. The customer uploads against the checklist and can see **only** the checklist and their own uploads.
- The internal user can **delete a wrong upload and mark it "Re-upload required" with a note**. The customer sees the note and uploads again.
- **Freeze** (internal user) locks the request. Files are copied into the customer's folder (01 Customer Uploads/<Project>), `isFrozen=true` is set, and further customer edits are blocked. Unfreezing needs Admin with a reason, and it is logged.

### 3.8 Testing
**Lab**: `name`, `code`, `address`, `city`, `state`, `country`, `contactPerson`, `phone`, `email`, `accreditationBody` (NABL / CNAS / DAkkS / A2LA / BIS-recognized …), `accreditationNumber`, `accreditationValidTill`, `accreditationCertificateFile`, `scopeFile`, `isBisRecognized`, `paymentTerms`, `avgTatDays`, `rating` (1–5, internal), `isActive`.
**Standard**: `code` (e.g. `IS 13252 (Part 1)`, `IEC 62368-1`, `EN 55032`), `title`, `edition`, `scheme`, `productCategory`.
**Test**: `name`, `standard`, `productCategory`, `description`, `defaultSampleQty`.
**LabTestOffering** (price list; one test/standard can exist at many labs, and one lab can offer many tests): `lab`, `test`, `standard`, `purchasePrice`, `currency`, `purchasePriceInr` (computed at current FX), `tatDays`, `sampleQtyRequired`, `inAccreditedScope` (bool), `validFrom`, `validTo`, `notes`.
- **Lab recommendation:** for a chosen test and standard, list valid offerings sorted by **landed cost in INR** (price plus configured logistics cost per lab city), with TAT, accreditation status and rating shown. Highlight the cheapest accredited offering as **Recommended**. Let the user pick any lab and record `recommendedLab` vs `chosenLab`, with a reason if they differ.
- Import the price list from Excel (template downloadable) and allow bulk update.

**TestRequest (TRF)**: `trfNumber` (`IC/TRF/2026-27/0001`), `project`, `company`, `lab` (internal), `status` (Section 7), product info: `productName`, `brand`, `modelNumbers` (list), `seriesModels`, `ratings` (voltage/current/power…), `productDescription`, `hsCode`, `manufacturerName`, `manufacturerAddress`, `factoryAddress`, `countryOfOrigin`, `sampleQty`, `standards` (multi), `tests` (lines with test, standard, qty, **internal** cost and sell), `specialInstructions`, `filledByCustomer` (bool), `customerFormToken`, `qrCode`, `labelPrintedAt`, `internalCostInr`, `soldPriceInr`, `marginInr`.
- The TRF is created internally **or** by sending the customer a link. The customer form shows product fields **only**: no labs, no prices, no internal notes.
- Generate the TRF PDF in Instacertify branding, plus a lab-facing version that carries lab details and no sell price.

**Sample**: `sampleCode` (`S-2026-000123`), `trf`, `qty`, `conditionOnReceipt`, `photos`, `currentLocation` (Customer / In Transit to Instacertify / Instacertify Facility / In Transit to Lab / Lab / Returned / Disposed), `inboundCourier`, `inboundAwb`, `outboundCourier`, `outboundAwb`.
**SampleEvent** (tracking log; append-only): `sample`, `trf`, `status`, `occurredAt`, `user`, `note`, `attachment`, `courier`, `awb`.
**TestReport**: `trf`, `company` (auto-mapped), `project`, `reportNumber`, `lab`, `draftFile`, `finalFile`, `issueDate`, `validTill`, `status`. The final report is filed automatically to the customer's folder `04 Test Reports` and appears on the Company page.

### 3.9 Finance mirror (read from Zoho Books; Zoho is the source of truth for accounting)
**ZohoInvoice**: `zohoInvoiceId`, `invoiceNumber`, `company`, `project`, `quotation`, `date`, `dueDate`, `currency`, `total`, `balance`, `totalInr`, `balanceInr`, `status`, `lastSyncedAt`.
**ZohoPayment**: `zohoPaymentId`, `company`, `date`, `amount`, `currency`, `amountInr`, `invoices` (links).
**ZohoEstimate**: mirror of PIs pushed or created in Zoho.

### 3.10 Hub-only tables (not in Twenty)
`integration_connection` (type, environment, auth JSON encrypted, status, lastSyncAt, lastError), `sync_cursor`, `oauth_token` (encrypted), `fx_rate` (currency, rateToInr, weekStart, source, isManualOverride, setBy), `portal_token` (hashed token, purpose, entity, expiresAt, revokedAt), `audit_log`, `webhook_inbox` (raw incoming payloads for replay), `insight_metric` (connector, metric, date, value, dimensions).

---

## 4. Lead capture

### 4.1 Generic ingest endpoint (Hub)
`POST https://hub.instacertify.com/api/v1/leads/ingest/{sourceSlug}`
- Auth: header `X-Ingest-Key` (per-source key, hashed in DB) **or** HMAC-SHA256 signature header `X-Signature` over the raw body with a per-source secret. Rate-limit per key.
- Body accepts flexible JSON. A **field mapping** per source (configured in the admin UI) maps incoming keys to Lead fields.
- Flow: store the raw payload in `webhook_inbox`, then normalize (phone to E.164, trim, country/state/city lookup), then dedupe (Section 3.2), then create or attach in Twenty, then auto-assign (round-robin among Sales or a rule by service/state), then notify the assignee.
- Return `201 {leadId}` or `200 {duplicateOf}`. Never return internal data.

### 4.2 Sources
- **instacertify.com:** the website forms post to the ingest endpoint (server-side, so the key is never exposed in browser JS). Also build a configurable "**Instacertify.com API connector**" (base URL, API key, endpoints) so the CRM can **pull** submissions if the website stores them and can push service catalog updates to the website later. Provide a ready-to-paste snippet for the website developer in `docs/API.md`.
- **IndiaMART:** IndiaMART Lead Manager CRM integration (pull API using the CRM key from the IndiaMART seller panel). Poll every 10 minutes within IndiaMART's allowed frequency and time-window limits. **Verify the current endpoint, limits and response format from IndiaMART's official docs before coding**, store the last pulled time in `sync_cursor`, and map query ID, product, sender details and city/state.
- **Google Ads:** lead form asset webhook (Google Ads posts to our URL with a key we define). Capture `gclid`, campaign, ad group and keyword where available. Organic Google Search leads come via website forms with UTM/referrer detection: if there is no `gclid` and the referrer is google, the source is Google Search.
- **Phone calls:** a quick-add form inside Twenty (minimum fields, 30 seconds to log), plus an optional IVR/cloud-telephony webhook (generic, e.g. Exotel/Knowlarity style) that maps caller number and call ID.
- **Consultants / referrals:** manual entry with a required consultant or referring company.
- **Add new source:** UI for permitted users. A new webhook source automatically gets a slug, a key and a mapping screen.

### 4.3 Lead rules
- Required fields: name, phone, company name, country; **city and state if country = India**. Ingest from external sources may arrive incomplete. Mark such a lead `Needs Info` instead of rejecting it.
- Follow-up SLA: a new lead with no activity within `LEAD_SLA_HOURS` (env, default 4 working hours) alerts the assignee and the Ops Manager.

---

## 5. Quotations

### 5.1 Import the existing quotation library (one-time, Phase 2)
The old system is **ERPNext/Frappe at `https://next.instacertify.com`**. Write an import script in `apps/instacertify-hub/scripts/import-erpnext.ts`:
- Auth from env `ERPNEXT_URL`, `ERPNEXT_API_KEY`, `ERPNEXT_API_SECRET` (preferred, from a **read-only** API user) or `ERPNEXT_USER` / `ERPNEXT_PASSWORD`.
- Read through the Frappe REST API (`/api/resource/<DocType>`): Quotation and Quotation Item, any custom quotation-template doctype in the `instacertify` app, Customer, Contact, Address, Item, Terms and Conditions, and Print Format (to copy layout and wording).
- First run in `--dry-run` mode and write `import-report.md` listing what will be created. Then create QuotationTemplates (deduplicated by service), Companies and Persons (dedupe by GSTIN/email/phone), and keep `importedFrom` on every record.
- Study the old print formats and **match their structure and wording** in the new PDF templates, restyled in Instacertify branding. Show the owner 2–3 sample PDFs for sign-off.

### 5.2 Building a quote
- Start from a template (searchable dropdown filtered by service/category) or blank. Every field stays editable.
- Testing lines: pick test and standard, the lab recommendation panel opens (Section 3.8), the cost auto-fills from the chosen offering, and the sell price defaults to cost × markup (env `DEFAULT_TESTING_MARKUP`).
- Live panel (internal only): total cost, total sell, margin INR and %, FX used.
- Multi-currency: the quote currency can be any enabled currency. The PDF shows the quote currency. Twenty stores both the quote currency and INR.
- **One quote can show multiple currencies** when needed (e.g. consulting in INR and testing at a foreign lab in USD): each line has its own currency, totals are grouped per currency, and an INR grand-total equivalent is shown, with an option to hide it on the PDF.
- Revisions: "Revise" creates R1, R2… linked to the parent, and the old one becomes Superseded.

### 5.3 Weekly exchange rates
- Job runs every **Monday 09:00 IST** and fetches rates for all enabled currencies to INR from a configurable provider (`FX_PROVIDER`: e.g. `frankfurter` (ECB reference rates, free) or `exchangerate_host`, or a paid provider, or manual). Store the results in `fx_rate` with `weekStart`.
- Admin screen: view history, **manual override** for the week (logged), and add/enable currencies.
- Quotes lock the rate at the moment they are **sent**. Drafts use the current week's rate.
- If the fetch fails, keep the last rate, alert Admin, and retry daily.

### 5.4 Sharing and customer approval (like the old CRM)
- "Send quote" emails the contact a portal link: `https://portal.instacertify.com/q/{token}` (long random token, expiry = validity date + 30 days, revocable). A WhatsApp-ready share text is also provided.
- The portal page shows the branded quote, a PDF download, and **Accept** and **Request Changes / Reject** buttons.
  - Accept requires the name, designation and email of the person accepting plus a checkbox on the T&C. Capture timestamp, IP and user agent, then email a confirmation to the customer and notify the quote owner and Admin.
  - Request Changes / Reject requires remarks. Notify the owner and set the quote status accordingly.
- First open sets `viewedAt` and notifies the owner.
- The portal payload is built by a dedicated serializer (Section 9). **No cost, lab-cost, margin or internal-note fields ever.**

### 5.5 On acceptance
1. Quote status becomes Accepted.
2. **Push PI to Zoho Books** (Section 6.2). This is automatic, or manual by button depending on the setting `ZOHO_AUTO_PUSH_PI`.
3. **Create Project(s)** from the quote by category: Consulting/Certification → Project; Testing lines → Testing Project with a draft TRF per lab; Mixed → parent plus children. Carry over company, contact, owner, service, revenue and cost.
4. Create the document request from the service's checklist template (draft, ready to send).
5. The quote status becomes Converted once projects exist.

---

## 6. Zoho Books integration (accounting stays in Zoho)

### 6.1 Connection
- OAuth 2.0 (server-based app) registered in the Zoho API console for the **India data centre**: accounts URL `https://accounts.zoho.in`, API base `https://www.zohoapis.in/books/v3`. Make the DC configurable.
- Env: `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REDIRECT_URI`, `ZOHO_ORG_ID`, `ZOHO_DC=in`. Store the refresh token encrypted in `oauth_token`, refresh the access token automatically, and show a "Connect Zoho Books" button in the Hub admin UI.
- Scopes: least privilege needed for contacts, estimates, invoices, customer payments, credit notes, items, currencies and reports (read), plus estimates and contacts (create/update).
- Respect rate limits (about 100 requests per minute per organization, plus daily plan limits). Throttle in the queue and back off on 429.

### 6.2 Push (CRM → Zoho)
- **Contact:** find by `zohoContactId`, else search by GSTIN, else email, else create. Map billing/shipping address, GST treatment (registered / unregistered / overseas / SEZ), place of supply (state code), currency and primary contact person. Save `zohoContactId` back to the Company.
- **PI (Proforma Invoice):** create a Zoho Books **Estimate** (used as the PI; confirm the owner's existing Zoho practice in Phase 3 — Estimate vs Sales Order) with lines where `includeInZohoPi = true`, mapped to Zoho items via `Service.zohoItemId` (a mapping screen for unmapped services blocks the push with a clear message), quote currency, exchange rate, taxes, reference number = quote number, and T&C. Save the estimate ID and number back to the Quotation.
- Lines paid directly to a government portal or directly to the lab by the customer are **not** pushed (`includeInZohoPi = false`) but remain on the customer quote.
- Never create duplicate pushes: use an idempotency key = quotation ID + revision.

### 6.3 Pull (Zoho → CRM)
- Every 30 minutes (and on demand), pull changed **invoices, customer payments, credit notes and estimates** using a `last_modified_time` cursor. Upsert into the ZohoInvoice / ZohoPayment / ZohoEstimate mirrors, link to Company by `zohoContactId`, and link to Project/Quotation by reference number.
- Update `Company.outstandingInr` and `lifetimeRevenueInr`.
- Nightly full reconciliation for the last 90 days.

### 6.4 Sales and receivables dashboard
Use the Indian financial year (April–March) and INR throughout:
- Quotes: sent / accepted / rejected count and value; win rate; average days to accept; pipeline by stage.
- Sales: invoiced this month / quarter / FY versus last year; by service, by sales user, by lead source.
- **Receivables:** total outstanding, ageing buckets (0–30, 31–60, 61–90, 90+ days), top 10 debtors, overdue list with a "send reminder" action.
- Collections: received this month and expected this month (by due date).
- **Testing margin:** sold vs purchase price per TRF, per lab, per test, per month.
- **Lead source ROI:** leads → quotes → won → revenue per source and per consultant, and cost per lead where `costPerMonthInr` is set.
- Build with Twenty dashboards/charts if the pinned version supports the needed charts. Otherwise use a Hub-served dashboard page embedded in Twenty (front component or iframe widget, per the current Twenty App docs).

---

## 7. Testing: sample tracking (proper, step-by-step)

TRF and sample status flow. Each step writes a SampleEvent with user, time, note and optional attachment/AWB:

1. **TRF Generated**
2. **Sample Dispatched by Customer** (customer can enter courier + AWB on the portal)
3. **Sample Received at Instacertify Facility** (condition, photos, qty check, **print QR label**)
4. **Dispatched to Lab** (courier + AWB or hand delivery)
5. **Received at Lab**
6. **Testing Started**
7. **Testing In Progress** (optional interim notes)
8. **Draft Report Available**
9. **Draft Shared with Customer** (portal link)
10. **Draft Approved by Customer** *or* **Draft Changes Requested** (loops back to 8 with remarks)
11. **Report Printed / Final Issued**
12. **Report Uploaded** (final file, auto-mapped to customer profile, folder `04 Test Reports`)
13. **Closed**

Side statuses: **On Hold** (reason required), **Sample Returned to Customer**, **Sample Disposed**, **Cancelled**.

- Statuses only move forward, except via an explicit "Revert" action (Ops Manager+, reason logged).
- Each step can trigger an email or in-app notification to the owner and, where flagged `customerVisible`, to the customer.
- The TRF record shows a **visual timeline/stepper**, and the Company page lists all TRFs with their current step.
- Add a Kanban view of TRFs by status for the operations team.
- **Overdue alerts:** if a step exceeds its expected duration (configurable per step; e.g. testing > lab TAT), alert the owner.

### 7.1 QR labels for traceability
- Each Sample gets a QR code encoding `https://track.instacertify.com/s/{sampleCode}` with a short random suffix that is not guessable.
  - A **logged-in internal user** scanning it gets redirected to the TRF/Sample record and gets quick-action buttons to advance the status (e.g. "Received at facility", "Dispatched to lab").
  - **Anyone else** sees a minimal public page: Instacertify logo, sample code, product name, current status. No customer name, no lab name, no prices.
- **Label design:** Instacertify logo, QR (logo in the centre with error-correction level H), sample code, TRF number, product name (truncated), sample *n* of *N*, date received.
- **Thermal printer output:**
  - Label size is configurable. Defaults: **50 × 25 mm** and **58 mm**/**80 mm** roll width. ⚠ The owner wrote "8mm thermal printer". Confirm the exact printer model and label size in Phase 5 before finalizing the layout.
  - Generate both (a) a PDF at the exact label size for browser printing and (b) raw **TSPL** and **ZPL** commands for direct printing on common thermal printers (TSC/Xprinter/Zebra). Settings: printer language, DPI (203/300), label width/height, gap.
  - Batch print all labels for a TRF; reprint is logged.
- QR codes also appear on Quotations, PIs, TRFs and Reports and resolve to a verification page.

---

## 8. Insights and future integrations

### 8.1 Zoho Social insights
- Build a connector **"Zoho Social"** in the Hub's integration registry: OAuth/token config, brand ID, and a scheduled pull of post/page metrics (impressions, reach, engagement, clicks, followers by channel) into `insight_metric`.
- **First verify from Zoho's current official developer documentation that Zoho Social exposes an analytics API to your plan.** If it does not, implement a fallback: scheduled **CSV/Excel import** of Zoho Social report exports (upload screen plus email-in or folder pickup), mapped into the same `insight_metric` table. Report back which path was taken.

### 8.2 Configurable additional insight APIs (generic connector)
Admin UI to add a new connector without code:
- `name`, `baseUrl`, auth type (None / API key in header / API key in query / Bearer token / Basic / OAuth2 client credentials), secrets (encrypted), and one or more **endpoints**: method, path, query params, schedule (cron), pagination style, and **JSONPath mapping** from the response to metric name, date, value and dimensions.
- "Test connection" and "Preview mapping" buttons.
- The mapped metrics appear on an **Insights dashboard** (cards and charts by connector) alongside lead-source performance from the CRM itself.
- Likely future connectors to keep in mind (don't build yet): Google Ads reporting, Google Search Console, Google Analytics 4, LinkedIn page, Meta pages.

### 8.3 HRMS (placeholder for the future)
- Register an **HRMS connector** type with config fields (base URL, auth, employee endpoint) and a stubbed sync interface: `syncEmployees()`, `getAttendance(userId, range)`, `getLeaves(userId)`.
- Map `workspaceMember ↔ hrmsEmployeeId`.
- Add an inbound webhook endpoint `/api/v1/hrms/webhook` (key-protected) that currently only stores payloads.
- WorkLog hours should be exportable for future HRMS/payroll use.
- No HR features beyond this now.

---

## 9. Customer portal and data-leak protection (mandatory)

The portal (`apps/customer-portal`) is used for quote view/accept, TRF filling, document upload, draft report review and tracking.

1. The portal calls **only** Hub `/api/v1/portal/*` endpoints. It never receives a Twenty API key and never calls Twenty.
2. Each portal endpoint uses an explicit **allow-list DTO**. Never spread or serialize whole records.
3. Portal access works by **scoped token**: each token is bound to one entity (quote / document request / TRF / report) and one purpose, and is hashed in the DB, expiring and revocable. Optional email OTP for sensitive actions (accepting a quote, downloading final reports) via `PORTAL_OTP_REQUIRED=true`.
4. **Forbidden in any portal response:** `unitCost`, `costInr`, `costCurrency`, `purchasePrice*`, `internalCostInr`, `margin*`, `labOfferingRef`, `recommendedLab`, lab name/contact (unless `showLabName`), `rawPayload`, internal notes, WorkLogs not marked `customerVisible`, other companies' data, internal user emails/phones.
5. **Automated leak test (must pass in CI):** an E2E suite hits every portal endpoint with seeded data that contains distinctive cost values (e.g. `987654.32`) and lab names. It fails if any response body contains a forbidden key name or any of those seeded values.
6. Uploads: type/size validation, virus scan (ClamAV container), files stored privately, served through signed URLs that expire in 15 minutes.
7. Every portal action is written to `audit_log` and shown on the Company timeline.

---

## 10. Company 360° page (everything mapped)

On each Company record, show tabs or sections, using Twenty record-page layouts and relation widgets per the pinned version's capabilities:
- Overview: key details, outstanding INR, lifetime revenue, owner, lead source
- Contacts
- Leads and enquiries
- Quotations (all revisions, statuses, PDFs)
- Projects (with progress)
- TRFs and samples (current step)
- Test reports
- Files (Drive tree)
- Credentials (restricted)
- Document requests
- Invoices and payments (Zoho mirror)
- Renewals and reminders
- Work logs
- Timeline (everything, in date order)
- "**Attach other record**": map any extra file or note to the customer

---

## 11. Non-functional requirements

- **Performance:** list views under 1 s for 10k records; quote PDF under 3 s.
- **Backups:** nightly Postgres dump plus storage sync to off-server storage, keeping 30 daily and 12 monthly copies. Write and run a restore test in Phase 7 and document it in `RUNBOOK.md`.
- **Monitoring:** health endpoints, uptime check, job failure alerts by email to Admin, and a disk-space alert.
- **Security:** HTTPS only (Cloudflare Full Strict), strict CORS, rate limiting on public endpoints, Helmet headers, dependency audit in CI, 2FA available for internal users if supported by the pinned Twenty version.
- **Data export:** Admin can export any object to Excel. Others need permission (Section 2).
- **Indian specifics:** FY April–March numbering, GSTIN validation, Indian state list, `+91` default, ₹ formatting with lakh/crore grouping in INR displays.

---

## 12. Phases (do them in order; one at a time)

At the end of each phase, deliver: (1) a summary in plain English, (2) what the owner must test and how, (3) CI green, (4) a staging deploy, (5) `DECISIONS.md` updated.

### Phase 0: Foundation
- Fork and pin the latest stable Twenty tag. Local dev via docker compose. Staging compose for the VPS.
- Scaffold `apps/instacertify-twenty-app`, `apps/instacertify-hub`, `apps/customer-portal`, `infra/`, `docs/`.
- `.env.example` (no real secrets), admin seed from env (`nikhil@instacertify.com`), CI (lint, typecheck, tests).
- **Accept:** the owner can log in to staging CRM as admin; the Hub health endpoint is green; CI is green.

### Phase 1: Customers, leads and sources
- Objects: Company/Person extensions, LeadSource, Consultant, Service, Lead. Roles and permissions.
- Ingest endpoint, dedupe, auto-assign, SLA alerts. Website snippet. IndiaMART pull. Google Ads webhook. Phone quick-add. Add-new-source UI.
- Lead views: My Leads, New Today, Follow-ups Due, By Source (Kanban by status).
- **Accept:** a test lead posted with curl appears correctly; a duplicate phone does not create a second lead; India requires city/state; lead conversion creates Company+Person+Opportunity with the source kept.

### Phase 2: Quotations
- QuotationTemplate, Quotation, QuotationLine. ERPNext import (dry-run first). FX weekly job and admin screen. Branded PDF with QR. Approval rule. Portal quote page with Accept / Request Changes. Notifications. Revisions.
- **Accept:** create a quote from a template in USD with a testing line; the PDF shows no cost or lab name; the customer accepts via the link; the owner and Admin are notified; the leak test passes.

### Phase 3: Zoho Books
- OAuth connect (India DC). Contact push. PI (estimate) push on acceptance. Pull invoices/payments/credit notes. Sales and receivables dashboard.
- **Accept (against the Zoho test org):** the accepted quote creates a Zoho contact and estimate with correct currency and taxes; a payment recorded in Zoho shows on the Company page within 30 min; the ageing buckets are correct.

### Phase 4: Projects, files, document library, renewals
- Project creation from the accepted quote. WorkLogs. Customer drive folders. Credentials vault. Document checklist templates. Customer upload links with delete/re-upload and freeze. Renewal reminders.
- **Accept:** the full flow from quote → project → document link → customer uploads → internal deletes one and requests a re-upload → freeze → files in the customer's folder; a renewal reminder is created from the certificate expiry date.

### Phase 5: Testing
- Lab, Standard, Test, LabTestOffering plus Excel import. Lab recommendation. TRF (internal plus customer link). Samples, full tracking flow, QR labels (PDF + TSPL/ZPL), public track page, draft report approval via portal, final report auto-mapping, sold vs purchase margin.
- **Accept:** the same test at 3 labs shows the cheapest accredited one as Recommended; the customer fills a TRF via link without seeing any lab or price; the QR label prints at the configured size; scanning it as an internal user advances the status; the final report appears on the Company page; the margin report is correct.

### Phase 6: Insights and future connectors
- Zoho Social connector (or CSV fallback). Generic API connector builder. HRMS connector stub. Insights dashboard.
- **Accept:** a generic connector against a public test API maps a metric onto the dashboard; the Zoho Social path is documented and working.

### Phase 7: Hardening and go-live
- Permission audit per role, leak test review, backups and restore test, monitoring, production deploy, data migration from ERPNext (customers, contacts, open quotes, templates), user training notes in `RUNBOOK.md`.
- **Accept:** the owner signs off on staging and production goes live.

---

## 13. Definition of done (every task)
- Feature works on staging; tests were added and pass; no secrets in the diff; migration/App version included; audit logging in place; portal leak test still green; docs updated; plain-English summary given to the owner.
