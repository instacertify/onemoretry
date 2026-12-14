# How Instacertify works today, and how the new CRM will run it

Read on 14 December 2026 from the live desk at `https://next.instacertify.com/desk/instacertify-home`. This file is the operating model for leads, laboratories, testing, the quotation library, and the quotation print. Later build steps follow it. The login used to read the desk is not stored in this repo.

The old desk stays as it is. Nothing here was written back into it.

## What the home desk actually is

The home page is two blocks, not a list of menus.

- **Home Dashboard.** Greeting, live count cards, my tasks, the team calendar, my leads, a lead reminder hub (overdue and today, then upcoming), and open helpdesk tickets.
- **CRM Lead Tracker.** Where leads came from in the last 30 days: source, product or service, status, and AMC renewals due in 31 days. The Excel download is the source report.

Counts on that day: 196 leads, 12 lead sources, 129 quotations, 53 quotation-library templates, 5 laboratory records, 8 testing requests, 8 test-request forms, 9 sample-tracking records.

## Leads

A lead today is the standard customer lead plus Instacertify fields. Staff record the person or company, company size (Micro / Small / Medium / Large), phone, an alternate number, factory address, GST, and state. The request is one of Service, Testing, Certification, or Other, and it points at a project type (“inquiry for”).

The source is one of the 12 live sources, in this order: Website, Google Search, Google Ads, IndiaMART, Reference, Consultant, Google, Direct Call, Lead Generated, Referral by Existing Customer, Existing Customer, Other. A consultant or referral person is a separate link. Website leads also keep a website lead id.

Follow-up is a date, “what they need”, whether the lead was connected, a call count, and whether email and a quote were sent. Two people can own a lead: a salesperson and an operations manager.

The pipeline stage is its own list: Lead, Requirement Analysis, Technical Review, Quote, Negotiation, Order, Project, Case, Certification, Renewal. The old Open / Replied / Ordered / Lost status still sits beside it. That is the part that will change.

**How the new CRM runs leads**

- One pipeline. The stage list above is the status. Open / Replied / Ordered is not copied across.
- The 12 sources above are the starting list. Consultant stays a required link when the source is Consultant.
- Certification is its own request type. It is not folded into “service”.
- The home screen keeps the reminder hub: whom to call, who is overdue today, who is upcoming. Opening a card opens the lead so the remark can be logged.
- Sales and operations can both be assigned. The salesperson sees the lead. Operations sees it once it is quoted.
- GST, factory address, and company size are captured on the lead and copied onto the company when the lead is won. They are not typed a second time.
- A new enquiry with the same phone, email, or GST does not create a second lead. It adds a note on the existing one.

## Laboratories

A laboratory record has a name, initials, status, supplier link (used later for the purchase invoice), address, contact, accreditation text, and file attachments for the scope sheet, the certificate, and the scope PDF.

Each lab has a price library. One row is a test name, a standard, a category, a buying price, a suggested selling price, a margin, and a currency. The customer never sees the buying price.

The five records on the desk are LAB-0001 “tEST LAB”, LAB-0002 “TEST 2”, LAB-0003 Marquistech (MARQ), and two rows both named OHM LABORATORY (OL and OHM, one in Greater Noida). The first two look like trials. OHM is entered twice.

**How the new CRM runs laboratories**

- Same library: lab, then rows of test, standard, buying price, selling price, currency, and turnaround.
- The whole library stays internal. A quotation shows the lab name only when that quote is explicitly marked to show it.
- Trial rows and the duplicate OHM row are not copied. The real labs are Marquistech and OHM until you add the rest.
- When a test exists at more than one lab, the quote proposes the lab. Choosing a different lab requires a reason. The old desk only lets someone compare offers by hand.

## Testing

Testing is three linked records, and their statuses can disagree.

1. **Testing request** (`TR-YYYY-####`). Customer, project, quotation, product, test, standard, lab, sample count, buying price, selling price, and a team. Status runs: created, sample awaited, sample received, dispatched to laboratory, testing in progress, report available, report uploaded, report shared with the customer.
2. **Test request form** (`TRF-YYYY-####`). The form the customer fills: sample name, quantity, product, brand, model, ratings, standard, and remarks. Status runs draft, sent, submitted, under review, reopened, PDF generated, completed, cancelled.
3. **Sample tracking** (`SMP-YYYY-####`). Where the physical sample is: with the customer, in transit, at the Instacertify office, at the lab, in the warehouse, in storage, on the way back, returned, or discarded. The sticker preview is 50×25 mm. One sample can cover several tests when they use the same lab. Courier name and AWB are recorded. The report PDF is uploaded on the sample.

**How the new CRM runs testing**

- Keep the three records. They match how the office, the customer, and the lab each see the work.
- The sample’s location is the operational truth. The testing-request status follows that location instead of being a second list someone has to remember to update.
- The customer form still hides the lab, the buying price, and the selling price.
- The lab-facing sheet shows the test and the sample. It does not show what the customer is paying.
- The sticker stays 50×25 mm. The printer model is still needed before the direct-print commands are finished.
- A report is shared with the customer from the testing request, with a link. The customer does not see other companies’ reports.

## Quotation library

A quote starts from a library template, not from a blank page. There are 53 active templates.

| Category | Templates |
| --- | ---: |
| Consulting | 26 |
| Testing | 12 |
| Renewal | 10 |
| Other | 5 |

Families already in the library include ISO, EPR, BIS, BIS CRS, WPC, TEC, CDSCO, LMPC, BEE, IMEI, FMCS, MSDS, G mark, SABER, SONCAP, EMC, RF, RoHS, Safety, LM-79, FSSAI, and IP, plus renewal variants and a few general ones (training, audit, logistics).

A template owns:

- The category and the service family.
- Which print sections are on or off, and the heading text for each section.
- The narrative: about, standards, process, validity, timeline, samples, documents, scope, deliverables.
- For testing: subject, standards narrative, sample note, GST note, and the sample-handling policy.
- Commercial lines and test lines.
- Payment terms, cancellation, confidentiality, terms, and force majeure.
- The default bank account.
- Optional format files (PDF, Word, HTML) kept as reference, not as the print itself.

A commercial line has a label, a description, a currency, a unit price, a quantity, and a total. It also says who is paid (Instacertify, the government, the laboratory, or a third party) and whether the amount counts as Instacertify revenue or is a pass-through. A test line names the lab, the test, the standard, the sample count, the internal purchase price, and the selling price.

**How the new CRM runs the library**

- Creating a quotation still means picking a library format. The narrative, the section switches, the headings, and the default lines copy onto the quote.
- The template keeps the headings. A quote stores a heading only when someone changes it for that customer. Today every quote copies every heading even when nothing changed.
- Editing a template does not rewrite quotations already sent.
- Mixed work (consulting plus testing, or several products) stays one quotation with two line tables, the way the library already does it.
- Pass-through and “payable to the government / the lab” stay on the line. Reports can then show Instacertify revenue separately from money that only passes through.

## Quotation print

Three print layouts exist. The ones in use are **Instacertify Consulting Quotation**, **Instacertify Testing Quotation**, and **Instacertify Quotation**. Each is a letter, not an item grid.

The page always has: Instacertify Labs Private Limited, CIN and GSTIN, “Quotation”, quote number, date, currency, and “Prepared for”. Then the sections that the quote has switched on. Then the sign-off, “Yours faithfully, For Instacertify Labs Private Limited”.

Consulting and the combined layout show a testing-charges table (test, standard, samples, currency, price, total) and a commercials table (particulars, description, currency, unit price, units, total). The total is split into counted revenue and pass-through, then a final costing. The lab name is not a column on the customer table.

The testing layout adds the standards narrative, a note under the samples, the deliverables (test report, test results, certificate of compliance where it applies), “100% advance to start”, “testing starts when payment and the sample are in”, and the sample-handling lines already printed today: samples kept 15 days, return in India at ₹450 per kg plus GST, return outside India at USD 90 per kg.

Bank details on the print are the quote’s chosen account: beneficiary, bank, account number, IFSC, UPI, SWIFT, GSTIN, branch. They are not typed into the layout.

**How the new CRM prints a quotation**

- One branded layout. The category decides which sections appear. Three separate formats will not be maintained side by side.
- The wording of the sections above is kept. Headings can still be renamed on the template.
- The lab name stays off the PDF unless that quote is marked to show it. Purchase price, margin, and internal notes never print.
- A QR on the PDF opens a public check page. That page shows that the quote is genuine. It does not show cost or the lab.
- Government fees “payable in advance” and the 15-day / ₹450 / USD 90 sample-handling lines stay as the current default text. Say if those amounts have changed.

## What is deliberately not copied

- Two lead statuses at once.
- Two OHM laboratory rows, and the two trial labs.
- A heading field on every quote when the template heading was not changed.
- Customer portal passwords stored on the customer record. The new customer portal signs people in on its own. Staff do not keep the customer’s password.
- Writing any of this back into the old desk.

The CRM screens for this model are built in the later steps (leads, quotation library, quotation print, laboratories, testing). This file is the shape those steps must follow.
