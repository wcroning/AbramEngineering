# Abram Engineering Job App: Build Plan

Status: **draft for Wayne's approval** (Wayne commissions the build; Dean, the owner and inspector, is the person who uses the app) (10 Dec 2026). No code has been written.

Sources read end to end: `docs/SPEC.md`, `reference/README.md`, the NHVIM V3.2 PDF (73 pages), both rating letters (212462 Volvo, 438512 Kenworth), and the two claude.ai prototypes (Part B Certifier, Truck & Quad Dog Drawings), read directly from their artifacts.

Precedence used throughout: the decisions in Wayne's build brief > detailed spec sections > the "Workflow stages" overview. Anything still unclear that touches a compliance document is listed in section 10 as a question, not guessed.

---

## 1. What I found in the reference material

### 1.1 Rating letters (both are text PDFs, so no OCR is needed for these two)

| | 212462 (Volvo) | 438512 (Kenworth) |
|---|---|---|
| Produced by | Excel export, 2 pages | Word export, 2 pages |
| Page 2 | Only a title and the VIN repeated | Rest of the letter, "Page 2 of 2" |
| Layout | `Label : value` lines in two blocks (VEHICLE SPECIFICATION, MANUFACTURER'S MAXIMUM DESIGN RATINGS) | Prose ratings paragraph, then a component table where each line has `Component : make/model ... Rating: N kilograms` |
| Units | kg throughout | Tonnes in the prose ("26.50 tonnes", "97.0 tonnes"), kilograms in the table, mm for wheelbase/overhang |
| GVM | 28500 kg | 26.50 t, described as the *lesser of* component GVM 27.80 t or ADR braking GVM 26.5 t |
| GCM | 70000 GENERAL, 70000 B-DOUBLE, 90000 ROAD TRAIN | "Gross Train Combination Mass up to and including 97.0 tonnes" (no category given) |
| Front axle | "Front Axle & Suspension Static Rating 7500 kg" | Steer axle 7300, front suspension 7200, steer tyres 6900, wheels 7500, **Front Axle Assembly Rated Capacity 6900** |
| Rear axle | "Rear Axle & Suspension Static Rating 21000 kg" | Drive axles 20900, rear suspension 20900, drive tyres 21800, wheels 26400, **Rear Axle Assembly Rated Capacity 20900** |
| Tyre capacity | Front 8500, Rear 21800 | Steer tyres 6900, drive tyres 21800 (with sizes 295/80R22.5, 11R22.5) |
| Road Friendly | "YES RF2072" | Certificate No. RF2012 (in a sentence, not a field) |
| Other | Speed limited to ADR 65/00: YES; engine, transmission, axle ratio 3.40 | DOM May 2008, wheelbase 4280 mm, rear overhang 1370 mm, ADR64 certified, ADR61 compliance plate, category NC, axle ratio 4.10 |

Build consequences: extraction must keep every component rating separately (not just one "front axle" number) and record which one is the governing figure and why. The file-name-equals-last-6-VIN check works for both samples.

### 1.2 NHVIM V3.2

- 16 sections, each with an objective, relevant ADRs and numbered checks (e.g. 16.3) with lettered reasons for rejection (e.g. 16.3 d). Reference format stored by the app: `<section>.<check> <letter>`, e.g. `16.3 d`.
- The page layout is two columns, so plain text extraction interleaves columns. The reasons-for-rejection catalogue will be curated into `config/nhvim/v3.2/reasons.json` (semi-automated, then checked), with a test that every reference exists in the PDF text.
- **Heavy Vehicle Inspection Checklist (v1.3, Aug 2020):** numbered 1 to 53, but **items 21 and 36 do not exist**, so there are 51 items, not 53 as the spec says. Columns are **Pass / Fail only**; the form says "Cross out those items that are not applicable" and "This checklist is not a reason for rejection". Header fields match the spec.
- **Heavy Trailer Inspection Checklist (v1.1):** 36 items, Pass / Fail, same cross-out rule.
- The app will record Pass / Fail / N/A as asked; the report will render N/A as a struck-through row so it matches the manual's format.
- **Section 16 has more rules than the spec's table.** The full set, which goes into `config/nhvim/v3.2/section16.json`:

| Ref | Rule | Limit |
|---|---|---|
| 16.1 a | Width | 2.5 m; 2.55 m for a Safer Freight Vehicle (needs ADR 14/03, 35/07, 97/00, 99/00, 105/00, 106/00, 13/00) |
| 16.2 a–d | Height | Double-deck bus 4.4 m; livestock carrier, car carrier, specified semitrailer 4.6 m; other 4.3 m |
| 16.3 a–c | Length, heavy motor vehicle | Articulated bus 18 m; non-articulated bus 14.5 m; other 12.5 m |
| 16.3 (semi/dog a) | Articulation point to rear overhang line | Refrigerated semi (not RT/B-double) 9.9 m; other semi or dog 9.5 m; **post 1 Aug 2026 semitrailer up to 10.5 m** |
| 16.3 (semi/dog b) | Articulation point to rear of trailer | Refrigerated semi 13.6 m; semi not in RT/B-double 13.2 m; other semi 14.5 m; **tag or dog trailer 12.3 m** |
| 16.3 c | Semitrailer forward swing | Within a 1.9 m arc from the front articulation point |
| 16.3 d | Dog trailer / converter dolly drawbar | Coupling centre to front articulation point ≤ 5.0 m |
| Pig a | Pig trailer drawbar | Coupling centre to rear overhang line ≤ 8.5 m |
| RT a | Road train trailer drawbar | ≥ 3.0 m |
| 16.4 HMV a | **Rigid truck rear overhang** | Lesser of 60% of front axle → rear overhang line, or 3.7 m |
| 16.4 Dog a | Dog trailer rear overhang | Lesser of 60% of front articulation point → rear overhang line, or 3.7 m |
| 16.4 Pig a | Pig trailer rear overhang | Lesser of front of body → rear overhang line, or 3.7 m |
| 16.4 Semi a | Semitrailer rear overhang | Lesser of 60% of articulation → ROL, or 3.7 m; **post 1 Aug 2026 trailers may be designed to 4.0 m** |
| 16.4 ROL | Rear overhang line | Single axle: axle centreline. Two axles where one has twice the tyres: 1/3 of the spacing from the axle with more tyres. Other groups: group centre. Steerable axles ignored unless all are steerable |

  Every Section 16 result for a PBS vehicle is shown as **Check** (never a fail), per the brief. Limits are chosen per unit by date of manufacture: on or after 1 Aug 2026 the post-August figures apply, before that the older ones (Q2).

### 1.3 Part B Certifier prototype (what gets reused)

- Opens the .docx with JSZip, parses `word/document.xml` with DOMParser.
- Finds each checklist table by a header row (within the first 6 rows) whose cells contain `(C1)`…`(C5)`; table code from `(A1)`, `(A2)`, `(A3)` in the first row; unit label rows ("Truck / Prime Mover"); handles `gridSpan`, `gridBefore` and `vMerge` continuation; groups merged rows into one item.
- C4: `w14:checkbox` content controls whose tag or alias is `YES` / `NO`; sets `w14:checked` and swaps ☐/☒.
- C5: writes text using the formatting of an existing run; if the cell ends with a label such as `RF number:` the value is appended after it.
- `Inspection Details` table: fills Certifier's name, Appointment No., Inspection location, Inspection date in the cell to the right of each label. Inspection/Desktop checkboxes in the A-table header.
- VIN cell: a C5 cell starting with `VIN` before the first item.
- Always rebuilds from a fresh copy of the template XML, so repeat generation never stacks edits. This becomes the core of the Word module, ported to a server-side TypeScript library with @xmldom/xmldom, and covered by tests against the real templates once they're uploaded.

### 1.4 AE01 drawing prototype (what gets reused)

- A4 **landscape** (842 × 595 pt), AutoCAD linework embedded as SVG path data, a JPEG logo, Helvetica text, title block (Rev, Drawn by, Date, Dwg no.).
- 20 dimension fields, of which some are derived from chainages (front overhang, wheelbase, drive group centre → coupling, drawbar, dog wheelbase, rear overhang, overall) and can be overridden; the rest are direct (body lengths and heights, floor heights, coupling height, swing radius R<1900 etc.).
- Chainages: bullbar, steer, drive 1, drive 2, coupling, truck body rear, dog body front, dog 1–4, rear.
- Other fields: track widths, dual spacings, bullbar widths and FOH1/2, body side heights, VINs, regos, widths, suspension.
- Checks already present: segment sum = overall; chainages increase; written-on-sheet vs computed mismatches; uncertain photo reads flagged amber.
- Its own minimal PDF writer and SVG export; JSON job file.

The prototype's field sheet already carries **two VINs and two regos (truck and trailer)**. That matters for the "one vehicle per job" rule; see question Q1.

---

## 2. Tech stack

| Layer | Choice | Reason |
|---|---|---|
| Language | TypeScript everywhere | One language for the PWA, the server and the shared rules (status machine, Section 16, naming), so the same tested code runs offline on the phone and on the server. |
| Front end | React + Vite | Mature, fast builds, and both prototypes are plain JS that ports across easily. |
| Offline | vite-plugin-pwa (Workbox) + Dexie (IndexedDB) | Service worker caches the app; IndexedDB holds the job, photos and an outbox of edits with no signal. |
| Server | Node 22 + Fastify | Small, fast, good streaming for photo uploads. |
| Database | PostgreSQL via Drizzle ORM | Relational data with an audit trail; typed schema and migrations in code. |
| Hosting | Google Cloud Run (web + worker) and Cloud Scheduler; Postgres on Neon (or Cloud SQL) | Pay-per-use for a one-person business, same Google account family as Gmail/Drive, Scheduler triggers the inbox poll. |
| Google APIs | `googleapis` Node client | Official client for Gmail, Drive and Picker token handling. |
| Word | JSZip + @xmldom/xmldom (port of the Certifier) | Edits the real NHVR form XML in place, so checkbox controls, styles and layout survive untouched. |
| Word → PDF | LibreOffice headless in the container | Needed for "send Part B as PDF"; faithful enough for checkboxes and tables, and runs offline of Google. |
| Word diff | Own table-aware diff (rows keyed by C1–C5 and table code) + `diff` for text | A row-level diff maps straight onto "Part B row, app value, file value". |
| PDF reading | pdfjs-dist (text, rendering) + mupdf.js (vector paths) | pdf.js for letters; MuPDF gives the raw linework and text positions needed to build a template from a CAD PDF. |
| Drawing | SVG in the browser; vector PDF export ported from the prototype; `qrcode` | Keeps the prototype's exact linework and A4 output. |
| Photos | `exifr` | Reads date taken and GPS on the device, offline. |
| Maps | Google Maps Platform: Geocoding, Routes (route matrix for distances and leg times), Maps JavaScript | Best Australian rural address coverage and real driving times. |
| AI reading | Claude API, `claude-opus-5-5`, `@anthropic-ai/sdk`, structured outputs (JSON schema), PDF and image input | Reads letters, plates and handwriting into a fixed schema with a confidence and a source for every value. |
| Tests | Vitest (unit), Playwright (end to end, including offline mode), MSW (mock Google APIs) | Fast unit tests on the fixtures; real browser tests for offline capture. |

Everything that changes without a code change lives in `config/`: Part B form definitions and photo checklists, drawing templates, NHVIM checklists, reasons and Section 16 limits, the email template, confidence thresholds, home base, the 60 km radius.

---

## 3. Data model

All tables have `created_at`, `updated_at`. Nothing is hard-deleted; records are archived. Every change writes an `audit_event`.

**Core**

| Table | Key fields |
|---|---|
| `job` | `id` (`AE-00001`, from a DB sequence, never reused), `seq`, `status`, `created_at` (Australia/Sydney), `customer_id` (nullable while "to confirm"), `part_b_form_rev_id`, `drawing_template_rev_id`, `inspection_type` (always PBS Part B), `inspection_date`, `inspection_time`, `site_address`, `site_lat/lng`, `address_confirmed_at`, `site_contact`, `preferred_date_text`, `location_comments`, `drive_folder_id`, `drive_folder_name`, `group_id` (links jobs split from one email), `started_at`, `in_review_at`, `confirmed_at`, `closed_at` |
| `customer` | `id`, `name`, `abn`, `contact_name`, `email`, `phone`, `billing_address` |
| `customer_match_key` | `customer_id`, `kind` (`email` / `domain`), `value` (lower-case) |
| `vehicle_unit` | `job_id`, `role` (prime mover / rigid truck / trailer 1 / trailer 2 / dolly; one job = one combination, per Q1), `make`, `model`, `vin`, `rego`, `dom`, `configuration` |
| `field_value` | The single store for every captured value. `job_id`, `key` (e.g. `unit[0].ratings.gvm`, `partb.A1-7.c5`, `drawing.wb`), `value`, `unit` (kg / mm / text), `status` (`not_checked` / `confirmed` / `changed`), `original_value`, `confirmed_by_at` |
| `field_candidate` | A proposed value that has **not** been accepted: `field_key`, `value`, `raw_text`, `raw_unit`, `confidence`, `source_id`, `reason` (`new_email`, `photo_read`, `handwriting_read`, `word_edit`, `letter_read`), `decision` (`pending` / `accepted` / `rejected`) |
| `source` | Where a value came from: `kind` (`email_body`, `file_page`, `photo`, `drawing_field`, `manual`), `file_id`, `page`, `quote`, `bbox` |
| `flag` | `job_id` or `email_id`, `type` (customer_to_confirm, address_to_confirm, multiple_vehicles, changed_value, uncertain_value, closed_job_match, photo_date_mismatch, confirmation_uncertain, word_edits_pending…), `payload`, `status` (open / cleared), `cleared_by_at` |
| `audit_event` | `job_id`, `actor` (Dean / system), `action`, `before`, `after`, `at` |

**Mail and files**

| Table | Key fields |
|---|---|
| `email` | `gmail_message_id`, `gmail_thread_id`, `wayne_from`, `original_from`, `original_from_name`, `original_date`, `subject`, `body_text`, `kind` (request / confirmation / unknown), `job_id`s matched, `match_rule`, `match_confidence`, `processed_label_at` |
| `file` | `job_id`, `drive_file_id`, `folder` (01–06), `name`, `original_name`, `mime`, `sha256`, `kind` (email, attachment, photo, field_sheet, drawing_pdf, drawing_svg, drawing_json, part_b, issued, confirmation) |
| `email_sent` | `job_id`, `to`, `subject`, `body`, `files` (with version), `gmail_message_id`, `sent_at` |

**Site capture**

| Table | Key fields |
|---|---|
| `photo` | `job_id`, `checklist_item` or `custom_label`, `seq` (01, 02…), `file_id`, `original_filename`, `taken_at`, `gps`, `source` (camera / upload), `date_mismatch` |
| `nhvim_result` | `job_id`, `vehicle_unit_id`, `checklist` (vehicle v1.3 / trailer v1.1), `item_no`, `result` (pass / fail / na), `reason_ref` (required on fail), `note`, `photo_id` |
| `nhvim_extra` | Brake stop test (distance from 35 km/h ≤ 16.5 m), breakaway operation check |
| `measurement` | Held in `field_value` with keys `drawing.*` plus non-drawn ones (TW, DS, bullbar widths, FOH1/2, body side heights) |

**Libraries (versioned, never overwritten)**

| Table | Key fields |
|---|---|
| `part_b_form` / `part_b_form_rev` | Name, revision, date, Drive file id of the blank .docx, parsed row map (A1/A2/A3 rows by C1–C5), photo checklist, field list |
| `drawing_template` / `drawing_template_rev` | Name, revision, configuration, linework SVG, field positions and names, derived-field formulas, title block |
| `nhvim_version` | V3.2 checklists, reasons and limits (config files, versioned) |

**Compliance and documents**

| Table | Key fields |
|---|---|
| `compliance_run` / `compliance_item` | `requirement_kind` (C3 row / NHVIM item / Section 16 / consistency), `ref`, `required`, `recorded`, `source_ids`, `suggestion` (meets / does_not_meet / check / no_evidence), `decision`, `comment`, `accepted_at` |
| `part_b_version` | `job_id`, `n` (v01…), `drive_file_id`, `name`, `generated_at`, `snapshot` (every value written), `sha256`, `last_seen_drive_md5`, `changes_since_previous`, `source_of_change` (app / manual edit) |
| `word_edit` | `part_b_version_id`, `row_or_field`, `app_value`, `file_value`, `decision`, `reason`, `variation_entry_id` |
| `variation_entry` | `job_id`, `revision` (e.g. v02), `description` (field, old → new, reason), `date` |
| `schedule_recommendation` | `job_id`, `other_job_id`, `date`, `distance_km`, `status` (open / accepted / dismissed) |

Percentages on the job list are computed from these: **Part B fields confirmed** = confirmed `field_value`s whose key is on the job's form ÷ fields on the form; **Measurements entered** = `drawing.*` fields with a value ÷ fields on the template. Both are 0% until a form and template are chosen.

---

## 4. Status state machine

One shared module (`packages/rules/status.ts`) used by server and PWA, with a unit test for every row.

| From | To | Trigger | Guard (all must be true) |
|---|---|---|---|
| (none) | New | Intake creates the job | — |
| New | Scheduled | Automatic, the moment the guard becomes true | Inspection date set; address geocoded **and** confirmed by Dean; no open "address to confirm" flag; Part B form revision chosen; drawing template revision chosen |
| Scheduled | New | Automatic if Dean clears the date, form or template | Guard above no longer true (logged) |
| Scheduled | In progress | **Start inspection** button (app can prompt when the phone is near the site) | Status is Scheduled |
| In progress | In review | Automatic when the guard becomes true | Every checklist photo present; every template measurement entered; compliance check run and every item accepted; every Part B value Confirmed or Changed; drawing PDF exported; a Part B version generated after the last confirmation; no open blocking flags or unreviewed Word edits |
| In review | Confirmed | Forwarded confirmation email matched with certainty | Job is In review; match is not flagged uncertain |
| In review | Confirmed | Dean assigns a flagged confirmation to the job | Dean's choice (logged) |
| Confirmed | Closed | **Close job** button | Status is Confirmed |
| Closed | (reopen) | Dean chooses "reopen" on a closed-job flag | See Q6 for which status it returns to |

Rules: there is no "Sent to Dean" status; sending is only logged. Nothing moves backwards silently; every transition, automatic or manual, writes an audit event with its trigger. Whether an In review job should drop back to In progress when a value later changes is Q5.

---

## 5. External integrations and OAuth scopes

Two separate Google sign-ins:

1. **App sign-in (who can use the app):** Google Sign-In with `openid email profile`, limited to an allowlist in config (Dean's address(es), plus Wayne's during the build if wanted). Session in an httpOnly cookie.
2. **Mailbox and storage grant (AEnewjob@gmail.com), done once:**

| Scope | Why | Notes |
|---|---|---|
| `https://www.googleapis.com/auth/gmail.modify` | Read forwarded emails and attachments, create and apply the processed labels | This is the narrowest scope that can apply labels to messages. It technically allows trash; the app has no code path that calls trash or delete, and a test fails the build if one appears. Restricted scope (see risk below). |
| `https://www.googleapis.com/auth/gmail.send` | Send only when Dean presses Send | Sent mail lands in the Sent folder automatically. |
| `https://www.googleapis.com/auth/drive.file` | Create and update the job folders and files | Only covers files the app creates or that Dean picks. The existing empty `Jobs` folder is granted once through **Google Picker** during setup; "upload from Google Drive" also goes through the Picker. |

Labels: `AE/Processed`, `AE/Needs review`, `AE/Confirmation`.

Other services:

| Service | Use | Credential |
|---|---|---|
| Google Maps Platform | Geocoding (AU bias), Routes route matrix (km and drive minutes), Maps JS | API key restricted to the app's domain and those APIs |
| Claude API | Letters, photos, handwriting, email body (site address, contact, preferred date) | `ANTHROPIC_API_KEY` |
| Google Cloud | Cloud Run, Scheduler, Secret Manager | Service account |

AI reading design: the model returns, for every field, `value`, `raw_text`, `raw_unit`, `confidence` (0–1), `page` and a verbatim `quote`. **Unit conversion is done in code, not by the model** (t → kg ×1000, "kilograms" → kg, m → mm), so it's deterministic and unit-tested. Values below a configured confidence (start at 0.85), or that fail a code check (17-character VIN without I/O/Q, VIN ends with the file name's 6 digits, kg within plausible range), become `field_candidate`s with an "uncertain value" flag. Text PDFs are sent with their extracted text as well as the PDF.

**Risk to know about now:** Gmail restricted scopes on an unverified Google Cloud app. In "Testing" mode Google expires refresh tokens after 7 days, which would make the inbox poll stop weekly. Moving a personal-use app to "In production" without verification is allowed for small user counts but Google's console has been fiddly about it this year (publish button disabled until branding fields are complete, which can need a homepage and privacy URL). `docs/SETUP.md` will walk through it, and the app will show a clear "reconnect Gmail" banner and email Dean's own address if the token ever stops working, rather than failing quietly.

---

## 6. Offline and sync design

Scope: everything from **Start inspection** to leaving site works with no signal: job details, the Part B form's photo checklist and on-site fields, the drawing template, NHVIM checklists, photos, measurements.

- **Before going offline:** when a job is Scheduled (and again on Start inspection) the PWA downloads a job pack into IndexedDB: job record, vehicle units, rating letter values, form definition and photo checklist, template linework and fields, NHVIM checklists and reasons, Section 16 limits. The day view shows "Ready offline ✓" per job.
- **Saving:** every field edit is written to IndexedDB immediately (on input, debounced to about 300 ms, and on blur) as an operation in an outbox: `{op_id (UUID), job_id, field_key, value, base_version, device_id, at}`. Photos are stored as blobs with their checklist item, EXIF date and GPS.
- **Uploading:** the outbox drains in order whenever the device is online (online event, app open, periodic retry with back-off; Background Sync where the browser supports it, which iPhone Safari doesn't). Photos upload in chunks and resume. The server applies each op exactly once (keyed by `op_id`), then files photos into `02 Site` with their final names.
- **Conflicts:** Dean may use a phone and a tablet. If an op's `base_version` is behind the server's for that field and the values differ, the server does **not** overwrite: it records the incoming value as a `field_candidate` and raises a "changed value" flag. Same value is a no-op.
- **What waits for signal:** photo reading (VIN, plate values) and handwriting reading need the Claude API, so offline they show "will read when back in signal". Checks that need no network run on the device: chainage order, segment totals, Section 16, missing photos, photo date vs inspection date.
- **Storage safety:** the app requests persistent storage, and should be installed to the home screen (on iPhone this protects it from Safari's storage clean-up). A visible sync badge shows pending items, and the app warns before Dean logs out or clears data with unsent items.
- **Tests:** Playwright runs the capture flow with the network cut, kills and reopens the page, then restores the network and checks every value and photo arrives once.

---

## 7. Milestones and acceptance tests

Each milestone ends with: tests run, a demo on the sample files, a commit, and a short "done / next" note to Wayne. Google APIs are mocked in automated tests; the demo uses the real AEnewjob account once the Google setup is done.

### M1. Foundations
Repo, CI, `.env.example`, `docs/SETUP.md` (Google Cloud project, OAuth consent, scopes, Picker for the Jobs folder, Maps key, Anthropic key, Cloud Run deploy). Data model and migrations; status module; app shell (PWA installable); sign-in; one-time Google grant for AEnewjob; job list.

Acceptance:
- Unit: status transitions (every row of section 4, and every illegal jump rejected); Job ID allocation (AE-00001, AE-00002…, AE-99999 → AE-100000 without breaking sort); folder name `AE-00001 Synergy Produce 101226` including Sydney-timezone date at midnight edges and characters Drive won't accept; photo name `AE-00001 Compliance plate 01.jpg` with numbering; Part B name `AE-00001 Part B v01 101226.docx` with v02…v10.
- A user not on the allowlist cannot sign in.
- Google grant requests exactly `gmail.modify`, `gmail.send`, `drive.file` (plus sign-in scopes); test fails if any other scope is added.
- Job list shows all eight columns; status filter; keyword search matches job ID, customer, VIN, rego, make, model, address, location comments and email text; Closed jobs hidden by default and found by search only when the toggle is on; sort by date and job ID.
- Static check: no call to any Gmail delete/trash or Drive delete/trash endpoint anywhere in the code.

### M2. Intake
Gmail poll (every 5 minutes via Scheduler, plus a "check now" button), forwarded-email parsing, job matching, customer matching, address reading, rating letter extraction, Drive filing, review queue.

Acceptance:
- Forwarded-header parser returns the original sender for Gmail web, Gmail mobile, Outlook (desktop and web), Apple Mail ("Begin forwarded message:"), and a forward-as-attachment (.eml); falls back to "customer to confirm" rather than using Dean's address. Needs Dean's sample emails (section 9).
- Matching order is job ID in subject → VIN → same customer and same original thread; a Closed-job match changes nothing and raises a closed-job flag; an open-job match adds files and raises "changed value" flags instead of overwriting.
- Customer match on full address, then domain; free-mail domains (gmail.com, bigpond.com, outlook.com…) are never matched on domain alone.
- An email covering two separate combinations creates two linked jobs with a "multiple vehicles" flag; a truck and its dog trailer stay one job (Q1).
- **Rating letter fixtures:** 212462 gives VIN `YV5RP80D6MD212462`, GVM 28,500 kg, GCM 70,000 / 70,000 / 90,000 kg with categories, front 7,500 kg, rear 21,000 kg, tyres 8,500 / 21,800 kg, RF2072. 438512 gives VIN `6F50000008A438512`, GVM 26,500 kg (with component GVM 27,800 kg kept), GCM 97,000 kg, front assembly 6,900 kg and each component rating, rear assembly 20,900 kg, RF2012, DOM May 2008, wheelbase 4,280 mm, rear overhang 1,370 mm, ADR64 yes. Every value has a page and quote. Unit normalisation tested separately (26.50 t, 97.0 tonnes, 7300 kilograms, 28500 kg, 4,280 mm).
- No site address in the body gives an "address to confirm" flag and the job can't be scheduled.
- Drive: folder and six subfolders created under `Jobs`; the email (as .eml and a PDF print) and each attachment saved unchanged in `01 Request`; folder renamed once when a "to confirm" customer is confirmed.
- Every processed email gets `AE/Processed`; re-running the poll creates nothing twice.
- Review queue lists every flag type and clearing one is logged.

### M3. Scheduling and map
Acceptance:
- Address confirmation geocodes, shows the pin, and stores lat/lng; a job can't reach Scheduled until it's confirmed.
- Map pins coloured by status, home base at Glenhaven, day picker, separate New layer, pin opens the job with its location comments.
- **60 km rule tests:** a new job within 60 km of a Scheduled job dated today or later gets "Schedule on <date> with <job ID>, <n> km away"; several matches listed closest first; past jobs and jobs In progress or later are ignored; exactly 60.0 km is included (to confirm); the recommendation shows Glenhaven → first job and last job → Glenhaven drive times.
- Accepting schedules the job on that date (Dean still confirms location); dismissing keeps it New.
- Day route: exact best order for up to 8 jobs (all orders tried), nearest-neighbour above that; leg times from the Routes API, with a straight-line estimate when offline.

### M4. On-site capture (offline PWA)
Acceptance:
- The chosen form's photo checklist appears; each photo attaches to its item via camera or upload (gallery, Drive Picker, computer); extra photos get a typed or picked label.
- Missing photos are listed before Dean marks the visit done.
- Photos read on upload (compliance plate, VIN plate, tyre sidewall, RF plate) show values with confidence; low-confidence values are flagged; nothing replaces an existing value without Dean's acceptance.
- An upload whose EXIF date differs from the inspection date is flagged; original file name kept in the photo log; renamed `AE-00001 VIN plate 01.jpg` and filed in `02 Site`.
- On-site Part B fields (from the form config) editable.
- NHVIM vehicle checklist (51 items) and trailer checklist (36 items), Pass / Fail / N/A; a Fail can't be saved without a reason-for-rejection reference from the catalogue; photo and note on fails; brake stop and breakaway checks recorded.
- Checklist report PDF in the manual's layout (header fields, groups, Pass/Fail columns, N/A struck through, notes), saved to `02 Site`.
- The offline Playwright test in section 6 passes.

### M5. CAD drawing templates
Acceptance:
- AE01 Truck and Quad Dog ported as template rev A with the same linework, 20 fields, derived rules and title block; a fixture job reproduces the prototype's PDF and SVG output.
- Template library with revisions; a job keeps the revision it started with.
- New template from a CAD PDF: linework kept, dimension figures removed, an editable field placed at each one, Dean names fields and the configuration. Tested on AE01-911.
- Phone/tablet entry with zoom, pan, tap-to-enter and Next; each figure saved on entry (offline).
- Checks: segment lengths sum to overall; chainages increase front to rear; wheelbase and rear overhang compared with the rating letter (tolerance in config); Section 16 rules for the configuration, shown as Check for PBS.
- A4 field sheet print with job ID, customer, location, date, make, model, VIN, rego, blank boxes and a QR code that decodes to the job ID.
- Handwritten sheet photo: matched by QR or job ID, figures filled, uncertain ones amber, figures already entered never overwritten without confirmation, sheet photo saved to `02 Site` as `Field sheet 01`. Tested on Dean's sample photo.
- PDF, SVG and job JSON exported to `03 Drawings`.

### M6. Compliance check
Acceptance:
- Missing-items tracker (photos and measurement fields); "Run compliance check" offered when complete, allowed early with missing items shown as No evidence; rerunnable.
- Checks each Part B C3 row, each NHVIM checklist result, each Section 16 rule, and cross-source consistency (VIN letter vs plate vs drawing, wheelbase letter vs drawing, GVM letter vs plate). A disagreement is Check, never Meets.
- Each item shows suggestion, required value, recorded value, source link, and Part B row or NHVIM reference.
- Dean accepts or changes each item with an optional comment; nothing reaches the Part B until accepted; summary counts of Meets / Does not meet / Check / No evidence.
- Section 16 unit tests: every rule in the table in 1.2 at, just under and just over the limit, including the rear overhang line rules for single, tandem, tri and twice-the-tyres groups, and steerable axles.

### M7. Part B document
Acceptance (all need the real templates; see section 9):
- Form library with revisions; adding a revision lists jobs not yet In progress on the older one and lets Dean move them.
- Review screen with Not checked / Confirmed / Changed on every value, section-level confirm, both original and corrected values kept.
- Generate Word at any time; unconfirmed values highlighted (yellow); C4 YES/NO checkboxes, C5 text (after existing labels), A1/A2 VINs, Inspection/Desktop box and Inspection Details written; the Certifier's Declaration and signature are never touched (test compares that part of the XML before and after).
- Row finding by C1–C5 headers proven on all five forms and the O'Brien Traffic completed example.
- Each press creates the next `vNN`; no existing file is overwritten (Drive file ids checked); version log shows date, time, changes and source.
- Manual Word edits: when the latest Drive file's checksum changes, and before any new version, the file is diffed against its generated snapshot; each difference lists row/field, app value, file value; accept updates the job and adds a variation/correction summary row (Revision number, Description incl. old → new and reason, Date); reject keeps the app value; an entry Dean already typed into the summary is recognised and not duplicated; generation is blocked while edits are unreviewed.
- Unit tests for the diff → variation summary on crafted edits (changed C5 text, flipped checkbox, edited VIN, added summary row by hand).

### M8. Documents, send and close
Acceptance:
- Documents tab lists every Part B version and drawing export with dates; Print opens the device print dialog (Part B as PDF via LibreOffice); Email lets Dean pick files and Word or PDF, with editable recipient, subject and message, and only sends on Send.
- "Send to customer (via Dean)" only on In review jobs: To is fixed to `dean@abramengineering.com.au`; body uses the placeholder template from the spec filled from the job; latest Part B as Word (PDF option) plus drawing PDF attached; Dean can edit; sent only on Send; logged on the job; status stays In review.
- A test asserts no code path sends mail without a Send action carrying a fresh confirmation token.
- Forwarded confirmation: recognised as a confirmation (not a new job), matched by job ID, VIN or thread to an In review job, filed in `06 Confirmation`, status set to Confirmed with the date; uncertain match or uncertain intent raises a flag and changes nothing.
- Close job button on Confirmed jobs; Closed jobs hidden by default.

---

## 8. Placeholders and configuration for the undecided items

| Undecided | How it's built until Dean decides |
|---|---|
| Names of the five Part B versions and what decides which one a job uses | Form library holds whatever is uploaded; Dean picks from the list. A rules file `config/part-b/selection.json` exists but is empty, so no suggestion is made. |
| Where updated Part B revisions come from | "Upload new revision" in the library (from computer or Drive Picker). |
| Which photos each Part B version needs | `config/part-b/<form>/photos.json`, seeded with compliance plate, VIN plate, tyre sidewalls (per axle), Road Friendly suspension plate, field sheet, plus a free-label option; Dean edits per form. |
| Whether the variation/correction summary is the same in all five | The Word module finds the summary table by its three headers (Revision number, Description, Date) per form; a form without it is flagged at upload. |
| Whether in-app changes also go into that summary | Setting `variationSummary.includeAppChanges`, default **off** (only accepted Word edits, as specified). |
| Which vehicle layouts need templates after Truck and Quad Dog | Library supports any number; new ones come from "new template from PDF". |
| Final customer email wording and whether photos are included | `config/email/send-to-customer.md` holds the spec's placeholder; setting `attachPhotos` default **off**. Signature line "Abram Engineering" as in the placeholder. |

---

## 9. Reference files still missing

These are listed in `reference/README.md` as "still to add" and are not in the project yet:

1. **`reference/part-b-templates/`**: the five blank PBS Part B Word templates. **Blocks M7, and the photo checklist and Part B % for M1–M4.** I won't assume their structure.
2. **Completed example**: "V240619 V7 PRP Item 68 O'Brien Traffic Part B" (the one the Certifier was tested on). Needed as the main Word fixture.
3. **`reference/drawings/`**: the AE01-911 AutoCAD PDF. Needed for "new template from PDF" (M5). (The AE01 linework itself I already have from the prototype.)
4. **A photo of a filled "Truck and Quad Dog template" field sheet** (M5 handwriting test).
5. **`reference/prototypes/`**: no longer needed. I read both prototypes directly from the claude.ai artifacts and will copy them into the repo in M1.

Not listed in the README but needed:

6. **Two or three real forwarded emails** (as Dean forwards them) saved as .eml (Gmail: ⋮ → Download message), ideally one with a rating letter attached, one with no site address, and one customer confirmation. Needed to test the forwarded-header parser on how he actually forwards (M2).
7. **Sample site photos** of a compliance plate and VIN plate (M4), any job.
8. Dean's **certifier name and appointment number** for the Inspection Details (stored in config, not code).

---

## 10. Questions for Wayne (some may need Dean)

Compliance-affecting (I will not guess these):

- **Q1. Decided by Wayne (10 Dec 2026): one combination per job.** A job holds the truck or prime mover plus its trailers, each a `vehicle_unit` with its own VIN and rego (matching Part B tables A1/A2/A3 and the AE01 sheet). An email is split into linked jobs only when it covers several separate combinations.
- **Q2. Decided by Wayne (10 Dec 2026):** vehicles built on or after 1 Aug 2026 use the post-August figures (trailer rear overhang 4.0 m, semitrailer articulation to rear overhang line 10.5 m); vehicles built before use the older ones (3.7 m, 9.5 m). "Built" is taken from the unit's date of manufacture (compliance plate or rating letter). If that date is unknown, the app uses the older, stricter figures and shows "date of manufacture needed".
- **Q3. Decided by Wayne (10 Dec 2026):** a GCM with no stated category (e.g. Kenworth 438512 "Gross Train Combination Mass up to and including 97.0 tonnes") is stored as an uncategorised GCM of 97,000 kg with its source quote, and flagged for Dean to assign to general, B-double or road train. It is not used in any Part B row until he does.
- **Q4. Decided by Wayne (10 Dec 2026):** the governing axle rating is the letter's stated assembly rated capacity when given, otherwise the lowest component rating (axle, suspension, tyres, wheels). Every component rating is shown alongside it with its source.

Workflow (I'll use the default unless you say otherwise):

- **Q5.** If a value changes after a job is In review, should it drop back to In progress automatically? Default: stays In review, raises a flag, and blocks "Send" until a new Part B version is generated.
- **Q6.** Reopening a Closed job from a closed-job flag: which status should it return to? Default: In review.
- **Q7.** 60 km: driving distance or straight line? Default: driving distance from the Routes API (straight line used only offline).
- **Q8.** Documents-tab email: the spec defaults its recipient to the customer, while Send to customer goes to Dean only. Keep the customer as the Documents-tab default? Default: yes, editable.
- **Q9.** Does a "customer to confirm" flag block scheduling, as "address to confirm" does? Default: no, only the folder name waits.
- **Q10. Answered by Wayne (10 Dec 2026): Dean uses an iPhone and a Lenovo Windows tablet.** The iPhone runs the app installed to the home screen from Safari (no Background Sync, so the outbox drains when the app is open; home-screen install protects offline storage). The Windows tablet runs it as an installed app from Edge or Chrome (Background Sync works there). Both devices are covered by the phone-and-tablet conflict rule in section 6, and Playwright tests run in WebKit (iPhone) and Chromium (Edge). The tablet can also open Part B versions in desktop Word, which is where the manual-edit detection in M7 matters most.
- **Q11. Agreed by Wayne (10 Dec 2026):** Google Cloud Run plus Neon Postgres (estimate A$10–30 a month including Maps; my estimate, not a quote).

Before M1 starts: add a code repository in Project settings (or let me create a private one in your GitHub account). Also: who does the one-time Google sign-in for AEnewjob@gmail.com and the Google Cloud setup, you or Dean?

---

## 11. Repository layout (proposed)

```
apps/web        React PWA
apps/server     Fastify API, Gmail poller, Drive, Word, PDF, Claude calls
packages/rules  status machine, naming, 60 km rule, Section 16, unit normalisation (shared, offline-safe)
packages/docx   Part B reader/writer/diff (port of the Certifier)
packages/drawing template engine, AE01 template, PDF/SVG export
config/         part-b/, drawings/, nhvim/v3.2/, email/, settings.json
fixtures/       rating letters, NHVIM, sample emails, Part B templates, field sheet photo
docs/           SPEC.md, PLAN.md, SETUP.md
```
