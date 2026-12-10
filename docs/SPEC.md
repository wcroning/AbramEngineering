# Abram Engineering – Inspection Workflow (App Build Spec)

Exported from the workflow doc on 10 Dec 2026, with the open questions brought up to date. Where the "Workflow stages" overview and a later section differ, the later section wins.

## Purpose

One app that takes a job from the emailed request to the finished certification pack: drawing, PBS Part B and supporting evidence. It should cut re-typing, so each value is captured once and reused everywhere it's needed.

Scope: Abram Engineering is an engineering business that inspects heavy vehicles against the NHVR National Heavy Vehicle Inspection Manual (NHVIM) V3.2. The manual applies to vehicles with a GVM or ATM over 4.5 t. Every job is a PBS Part B inspection.

## Workflow stages (overview)

1. **Request arrives**: customer email with job details, usually in attachments (often the manufacturer rating letter). Wayne forwards it to AEnewjob@gmail.com.
2. **Job set up**: create or update a job, match it to a customer, transpose attachment details into the job record, save files to Google Drive.
3. **Scheduling**: the job stays New until Wayne enters a date and confirms the location, and a Part B form and drawing template are chosen. It then moves to Scheduled.
4. **On-site inspection**: "Start inspection" moves the job to In progress. Wayne measures the vehicle, takes the required photos, fills some Part B fields and records the NHVIM checklist. Works offline.
5. **Drawing produced**: measurements go into the job's CAD drawing template (on phone/tablet, or read from a photo of the printed A4 sheet); checks run; PDF exported.
6. **Compliance check and Part B**: details are checked against the Part B and NHVIM; Wayne reviews every value; the Word Part B is generated with version control.
7. **In review and send**: once everything is entered and confirmed the job is In review; "Send to customer" emails Dean (Wayne acting as Dean) with the files.
8. **Confirmed and closed**: the forwarded customer confirmation sets Confirmed; Wayne closes the job manually.

Invoicing is not in scope for now.

## Job intake (stages 1–2)

Each forwarded customer email either creates a new job or updates an existing one. Every job is linked to a customer, covers exactly one vehicle, and has its details read into a standard job record and filed.

**Steps**

1. **Forward**: Wayne forwards the customer's email to the jobs inbox, AEnewjob@gmail.com. The app has access to that Gmail account, checks it for new mail, and labels each email once it's processed so nothing is read twice.
2. **Read**: the app reads the forwarded email: the original sender (from the forwarded header, not Wayne's address), subject, body and attachments.
3. **New or existing job**: the app looks for a job this email belongs to, in this order: job ID in the subject, VIN, then same customer and same original email thread.
    - Match on an open job: the existing job is updated. New files are added, changed values are flagged for review (never overwritten silently), and the change is logged.
    - Match on a Closed job (e.g. same VIN): nothing is changed. The email is flagged for Wayne to decide whether to start a new job or reopen the closed one.
    - No match: a new job is created with the next job ID. IDs start at AE-00001 and count up (AE-00002, AE-00003 …).
4. **One vehicle per job**: if an email covers more than one vehicle (more than one VIN), the app creates one job per vehicle, links them and flags them for review.
5. **Customer**: the original sender's address is matched to a customer, on the full address first, then the domain. No match: flagged "customer to confirm". Wayne picks or creates the customer, and the address is saved for next time.
6. **Location**: the site address (and site contact and preferred date, if given) is read from the email body. No address found: flagged "address to confirm". The job can't be booked until it's cleared.
7. **Vehicle details**: attachments are read and transposed into the job record. Each value keeps a link to the file and page it came from, and uncertain values are marked.
8. **File**: the email and attachments are saved to the job's folder in Google Drive.
9. **Review**: Wayne sees new and updated jobs with their flags (customer to confirm, address to confirm, several vehicles, changed values, uncertain values, closed-job match), clears them and confirms the job.

**Job record**

| Group | Fields | Usual source |
| --- | --- | --- |
| Job | Job ID, date received, status, inspection type (PBS Part B), Part B form and revision, drawing template | App |
| Customer | Name, ABN, contact name, email, phone, billing address | Customer record (matched by sender) |
| Inspection location | Site address, site contact, preferred date/time, location comments | Email body; flagged "address to confirm" if missing |
| Vehicle | Make, model, VIN, date of manufacture, rego, configuration | Rating letter, email |
| Ratings | GVM, GCM (general / B-double / road train), front and rear axle ratings, tyre capacities | Rating letter |
| Components | Engine, transmission, drive axle and ratio, front and rear suspension, Road Friendly cert. no., wheelbase, rear overhang, ADR64 | Rating letter |
| Files | Original email, each attachment, received date | Google Drive |

**What the two sample rating letters show**

| Field | Volvo letter (212462) | Kenworth letter (438512) |
| --- | --- | --- |
| Layout | Label : value table | Prose paragraph plus component table with a rating per line |
| Make / model | Volvo FH 6X4T | Kenworth K108 |
| VIN | YV5RP80D6MD212462 | 6F50000008A438512 |
| Letter date | 29/04/2021 | 10 September 2026 |
| GVM | 28,500 kg | 26.50 t |
| GCM | 70,000 kg general and B-double; 90,000 kg road train | up to 97.0 t |
| Front axle | 7,500 kg (axle and suspension) | 6,900 kg (assembly rated capacity) |
| Rear axle | 21,000 kg (axle and suspension) | 20,900 kg (assembly rated capacity) |
| Road Friendly | RF2072 | RF2012 |
| Extra detail | Speed limited to ADR 65/00 | Date of manufacture May 2008, wheelbase 4,280 mm, rear overhang 1,370 mm, ADR64 certified |

What this means for the build:

- Each manufacturer lays the letter out differently and uses different units (kg vs tonnes). The reader has to normalise to kg, not rely on a fixed template.
- The sample file names are the last six digits of the VIN. That can be used to check the VIN read from the letter.
- Neither letter gives the customer or the inspection location. Those come from the email body or the customer record.
- The rating letter is the main evidence for the Part B, so values read at intake flow straight into the Part B.

**Google Drive storage**

All job folders sit in one `Jobs` folder (already created, currently empty) in the Google Drive of AEnewjob@gmail.com:

- Jobs / <Job ID> <Customer name> <ddmmyy> /  e.g. `Jobs / AE-00001 Synergy Produce 101226 /`
    - 01 Request (original email and attachments, unchanged)
    - 02 Site (all photos, named for what they show; field sheet; notes)
    - 03 Drawings (drawing PDF, SVG, job JSON)
    - 04 Part B (generated Word versions)
    - 05 Issued (final signed pack)
    - 06 Confirmation (customer's confirmation email)

The app creates each folder when the job is created. The date is the day the job was created, so the name never changes after that. If the customer is still "to confirm", the folder is renamed once Wayne confirms them.

**Google account access**

- The app signs in to AEnewjob@gmail.com once, with Google sign-in, and is granted three permissions: read and label Gmail, send email when Wayne presses Send, and create and update files in Google Drive.
- It never sends email on its own and doesn't delete anything from Gmail or Drive.
- Access can be removed at any time from the Google account's security settings.

## Scheduling and job list (stage 3)

**Status**

1. **New**: created from an email. Stays New until scheduled.
2. **Scheduled**: Wayne has entered an inspection date and confirmed the location (and a Part B form and drawing template are chosen).
3. **In progress**: Wayne has arrived on site. He taps "Start inspection"; the app can also prompt him when his phone is at the site address.
4. **In review**: all details are entered and confirmed (photos, measurements, compliance check, Part B and drawing generated). The files are ready to share with the customer.
5. **Confirmed**: the customer has confirmed the job is complete. Wayne forwards their confirmation email to AEnewjob@gmail.com; the app saves a copy to the job's Drive folder and sets the status automatically.
6. **Closed**: set manually by Wayne on a Confirmed job.

**Scheduling a job**

- Enter the inspection date (and time, if needed).
- Confirm the site address. The app checks it can find the address on the map before the job moves to Scheduled.
- Location comments: a free-text field for anything to know before attending, such as check-in time and process, site contact names and numbers, access, PPE or induction. It shows on the job, the day view and the map pin.

**Job list**

- One list of all jobs with job ID, customer, vehicle (make, model, VIN), location, date, status, Part B fields confirmed and measurements entered.
- **Part B fields confirmed**: confirmed Part B fields as a percentage of all Part B fields on the job's form, e.g. 42 of 60 = 70%.
- **Measurements entered**: measurement fields with a figure as a percentage of all measurement fields on the job's drawing template, e.g. 18 of 20 = 90%.
- Both show 0% until a Part B form and drawing template are chosen, and update as Wayne works.
- Filter by status, and sort by date or job ID.
- Keyword search across every field: job ID, customer, VIN, rego, make, model, address, location comments and email text.
- A **Show closed jobs** toggle hides or shows Closed jobs. It's off by default; keyword search includes closed jobs when the toggle is on.

**Map view**

- Pins for each job, coloured by status, with home base at Glenhaven, NSW.
- Choose a day to see that day's scheduled jobs. New (unscheduled) jobs show as a separate layer.
- Tapping a pin opens the job, with its location comments.

**Same-day recommendations**

- Usually one job a day, as the drive to a site can take 2–3 hours. There is no fixed limit on jobs per day.
- Rule: a job within **60 km** of another job on the same day is recommended for that day. This applies to new jobs near each other, and to new jobs near a future Scheduled job.
- A day's trip runs Glenhaven → job → next job → … → home after the last job, whatever the time.
- When a new job is created, or its address is confirmed, the app checks it against every Scheduled job dated today or later. If one is within 60 km, the new job gets a recommendation: "Schedule on <date> with <job ID>, <distance> km away". More than one match: the closest first, the others listed below it.
- The recommendation shows on the new job, in the review list and on the map (a line between the two pins). It shows the distance between the jobs, the drive from Glenhaven to the first job and the drive home from the last.
- Accepting it schedules the new job on that date and adds it to that day's route; Wayne still confirms the location. Wayne can dismiss it and pick another date.
- Jobs in the past, In progress or later are not used.
- The day view orders that day's jobs to keep driving short, and shows the leg times between them.

## On-site inspection (stage 4)

- Wayne measures the vehicle, takes the required photos and fills in some (not all) Part B fields directly. The rest are filled from the rating letter and photos afterwards.
- The whole on-site stage works with no signal: the job, its Part B form, drawing template, entered figures and photos are kept on the device and uploaded when signal returns.

**Guided photos**

- The chosen Part B form sets a photo checklist on the job, such as the compliance plate, VIN plate, tyre sidewalls and the Road Friendly suspension plate.
- Each photo is attached to its checklist item, so the app knows what it shows. Wayne can take it with the in-app camera or upload it from files (phone gallery, Google Drive, or a computer). Missing photos are flagged before Wayne leaves site.
- Photos are read on upload, and the values found (for example VIN, make, model, ADR approval no., date of manufacture, GVM/GCM, tyre size and load index) are shown for a quick check on site.
- Uploaded photos are handled the same as in-app ones. The app keeps the photo's original date taken and location where the file has them, and flags an upload whose date doesn't match the inspection date.
- Every photo is saved to the job's 02 Site folder and named for what it shows: `<Job ID> <photo item> <nn>.jpg`, e.g. `AE-00001 Compliance plate 01.jpg`, `AE-00001 VIN plate 01.jpg`, `AE-00001 Field sheet 01.jpg`.
- The photo item comes from the checklist item. A photo that isn't on the checklist gets a label Wayne types or picks (e.g. "Drawbar"). Several photos of the same item are numbered 01, 02, 03. An uploaded photo is renamed the same way; its original file name is kept in the job's photo log.

**NHVIM checklists**

- The app turns each item of the NHVIM checklists into a pass / fail / N/A row to record results on site, with a photo and a note on any fail, then produces the completed checklist as a report in the manual's format.
- A fail has to cite a "reason for rejection" from the relevant NHVIM section (for example 16.3, length). The app stores that reference with each fail.

| Checklist | Items | Header fields | Groups |
| --- | --- | --- | --- |
| Heavy Vehicle Inspection Checklist (v1.3) | 53 | Registration, inspection date, odometer, VIN or fleet no., owner; optional: reason, location, time, make, model, rego expiry, colour | Identification, lights, glazing, seats and seatbelts, wheels and tyres, body, couplings, braking, steering, suspension, leaks, exhaust, mountings, air systems, chassis, mudguards, high-voltage, gas systems |
| Heavy Trailer Inspection Checklist (v1.1) | 36 | Same as above, minus odometer | Identification, braking, couplings, suspension, wheels/tyres/hubs, structure and body, lights and reflectors |

Other items to capture: service brake stop within 16.5 m from 35 km/h, and an operation check of trailer breakaway protection.

## CAD drawing templates (stages 4–5)

Every job gets a CAD drawing of the vehicle alongside its Part B. The drawing comes from a template library in the app, with every measurement an editable field that saves as soon as it's entered.

**Template library**

- Each template is one vehicle configuration: the vehicle linework, an editable field at each dimension position, and a title block (title, drawing no., revision, drawn by, date).
- The AE01 Truck and Quad Dog template (from drawing AE01-911) is the first one in the library.
- Templates have revisions like the Part B forms, and a job keeps the revision it started with.

**Choosing the template (while New)**

- For now Wayne chooses the template from the library list. Suggesting a template from the emailed files is planned for a later version.
- The drawing template, like the Part B form, is chosen before the job can be scheduled.

**No match: new template from a PDF**

1. Wayne uploads a CAD drawing PDF.
2. The app takes the vehicle linework from the PDF, removes the dimension figures, and places an editable field where each figure was.
3. Wayne checks the fields, names each one (e.g. wheelbase, rear overhang) and names the configuration.
4. The template is saved to the library for future jobs, and used on this job.

**Entering measurements on site**

- Works on phone and tablet: the drawing can be zoomed and panned, each field is tapped to enter its figure, and "next" moves to the next field.
- Each figure is saved the moment it's entered, so nothing is lost if the app closes or signal drops.
- Checks as figures go in: the lengths must add up to the overall length, running distances (chainages) must increase front to rear, and values are compared with the rating letter (e.g. wheelbase, rear overhang) and the NHVIM Section 16 limits.

**AE01 calculation rules (from the existing prototype)**

- Lengths come from the chainages (running distances from the front of the truck along the bottom of the field sheet). Group centre = the midpoint of its two axles.
- foh = steer; wb = drive centre − steer; then drive centre → coupling; coupling → dog front centre; dog centre → centre; rear overhang; overall = rear. Any value can be overridden.
- Non-drawn measurements are kept with the job: TW/DS, bullbar widths, FOH1/2, body side heights, VINs, regos, suspension.

**Print and fill by hand**

- A Print option produces the template as an A4 field sheet with the job details: job ID, customer, location, inspection date, vehicle make, model, VIN and rego.
- Each dimension has a blank box to write in, and the sheet carries the job ID and a QR code so a photo of it can be matched to the job.

**Upload a photo of the filled sheet**

- Wayne photographs the handwritten sheet, or uploads the photo from files.
- The app matches it to the job from the job ID or QR code, reads the handwritten figures and fills the template fields.
- Figures it isn't sure of are highlighted for Wayne to confirm. The sheet photo is saved in the job's 02 Site folder.
- Figures already entered in the app aren't overwritten without Wayne confirming.

**Output**

- The finished drawing is exported as a PDF (and SVG) to the job's 03 Drawings folder.
- The figures, with the other site measurements, feed the Part B dimension rows.

## NHVIM requirements for the app

- **Sixteen sections, same structure.** Each section has an objective, the relevant ADRs and lettered reasons for rejection: 1 Identification, 2 Brakes, 3 Couplings, 4 Steering and suspension, 5 Wheels, tyres and hubs, 6 Structure and body, 7 Seats and seatbelts, 8 Lights and reflectors, 9 Mirrors, 10 Windscreens, 11 Engine, driveline and exhaust, 12 LPG/NG/hydrogen/electric, 13 Buses, 14 Trailers, 15 Motorhomes and caravans, 16 Vehicle dimensions.
- **Section 16 dimension checks** (automatic, from the drawing values):

| Check | Limit |
| --- | --- |
| Width | 2.5 m (2.55 m for a Safer Freight Vehicle) |
| Height | 4.3 m (4.6 m for livestock, car carriers, specified semitrailers) |
| Length, rigid truck | 12.5 m |
| Dog trailer drawbar, coupling centre to front articulation point | 5.0 m |
| Dog trailer rear overhang | lesser of 60% of front articulation point to rear overhang line, or 3.7 m |
| Road train trailer drawbar | at least 3.0 m |

- The rear overhang line depends on the rear axle group, so the app needs the axle and tyre layout too.
- **Approvals override the general limits.** PBS and modified vehicles are assessed against their own approvals, such as the PBS Vehicle Approval. ADRs, Vehicle Standards and manufacturer specs take precedence over the NHVIM. So a dimension outside Section 16 shows as "Check against approval", not "fail".

## Part B form

Each job is tied to one Part B form version, chosen while it's New. The app fills that form from the rating letter, the site photos and the measurements, and Wayne reviews every row before it's issued.

**Form library**

- The app keeps a library of the Part B forms, about five versions, each stored as the blank Word (.docx) template.
- Each form has a name, revision and date. Forms are updated a few times a year, so a new revision is uploaded alongside the old one, never over it.
- Old revisions are kept, so an issued job can always be matched to the form it used.
- When a new revision is added, the app lists jobs not yet In progress that use the older one, and Wayne chooses whether to move them to the new revision.

**Choosing the form (while New)**

- Choosing a Part B form is part of confirming a New job. A job can't be scheduled without one.
- The app suggests a form from the vehicle details; Wayne confirms or changes it. The latest revision is attached by default.

**Filling the form**

| Source | Example details | Used for |
| --- | --- | --- |
| Rating letter | Make, model, VIN, GVM, GCM, axle and tyre ratings, Road Friendly no. | C3 checks, C5 justifications |
| Compliance plate photo | Make, model, VIN, ADR approval no., date of manufacture, GVM/GCM | VIN cells, identity checks |
| Other site photos | VIN plate, tyre size and load index, suspension plate | VIN check, tyre tables, RF no. |
| Drawing (job JSON) | Lengths, widths, overhangs, axle spacings | Dimension rows |
| Job record | Inspector name, appointment no., location, date | Inspection details |

- The existing Part B Certifier prototype finds each checklist row in the A1 (truck/prime mover), A2 (trailer) and A3 (combination) tables by their C1–C5 column headers, so it copes with new revisions without a fixed row order. It writes the C4 YES/NO Word checkbox controls, the C5 text (a value such as "RF2012" goes after an existing "RF number:" label), the VIN cells for A1/A2, the Inspection/Desktop box and the Inspection Details (name, appointment no., location, date).
- Where two sources differ (for example the VIN on the letter and on the plate), the row is marked CHECK, not ticked.
- Every value keeps a link to the photo or page it came from.
- Still to build: the tyre tables (axle no / tyre size / load index / configuration).
- The Certifier's Declaration is left blank for Wayne to sign himself; the app never adds a signature.

## Compliance check

Once every photo and measurement is in, the app checks the details against the Part B form and the NHVIM and suggests, for each parameter, whether it meets the requirement. Wayne makes the final call on every row.

**When it runs**

- The app tracks what's still missing: photos on the checklist and measurement fields on the drawing.
- When nothing is missing, it offers "Run compliance check". Wayne can also run it early; missing items then show as "No evidence".
- It can be run again after any detail is changed.

**What is checked**

| Requirement | Checked against | Example |
| --- | --- | --- |
| Part B C3 specification, row by row | Rating letter, site photos, drawing measurements | GVM on the compliance plate vs the Part B limit |
| NHVIM checklist items | Pass / fail entries and photos from site | Compliance plate affixed (item 2) |
| NHVIM Section 16 dimensions | Drawing measurements | Dog trailer drawbar no more than 5.0 m |
| Consistency between sources | Letter vs plate vs drawing | VIN on the letter matches the compliance plate |

**Suggestion per parameter**

| Suggestion | Meaning |
| --- | --- |
| Meets | Evidence satisfies the requirement |
| Does not meet | Evidence is outside the requirement |
| Check | Sources disagree, the value is unclear, or a PBS approval may allow it |
| No evidence | Nothing recorded for this requirement |

- Each suggestion shows the required value, the recorded value, where it came from (photo, letter page or drawing field), and the Part B row or NHVIM section it relates to.
- Wayne accepts or changes each suggestion and can add a comment. Nothing is written to the Part B until he has accepted it.
- A summary shows counts of Meets, Does not meet, Check and No evidence.
- Accepted results fill the Part B C4 (YES / NO) and C5 (justification) columns.

## Part B Word document: review, versions and manual edits

**Confirming populated details**

- A review screen lists every value the app filled in: job details, vehicle details, Part B rows (C4 and C5) and drawing figures.
- Each value shows its source and a status: Not checked, Confirmed or Changed.
- Wayne confirms each value, or confirms a whole section once he's checked it. A changed value keeps both the original and his correction.

**Generate Word**

- A "Generate Word" button is available at any time, even before everything is confirmed.
- Values not yet confirmed are highlighted in the draft.
- The file is saved to the job's 04 Part B folder in Google Drive.

**Version control**

- Each press creates a new file; earlier files are never overwritten. Name: `<Job ID> Part B v01 <ddmmyy>.docx`, then v02, v03 and so on.
- The app keeps a version log for the job: version, generated date and time, changes since previous, source of change (app or manual edit).

**Manual edits made in Word**

1. When the latest version in Drive changes, and every time before a new version is generated, the app compares that file with the version it generated.
2. Any differences are listed: Part B row or field, the app's value, the value in the file.
3. Wayne accepts each manual change (the app updates the job so later versions keep it) or rejects it (the next version uses the app's value).
4. Every accepted manual change is added to the variation/correction summary section of the Part B, which has three columns: **Revision number** (the Part B version it first appears in, e.g. v02), **Description** (the row or field, old value → new value, and the reason Wayne enters) and **Date**.
5. If a manual change has already been written into that section by hand, the app checks the entry is complete and doesn't add a duplicate.

- A new version is never generated over unreviewed manual edits; Wayne is asked to review them first.

## Print and email documents

- The job's Documents tab lists every saved file: each Part B version and each exported drawing, with its date.
- **Print**: opens the chosen file in the device's print dialog. A Part B prints from Word or as a PDF.
- **Email**: Wayne picks one or more files, and chooses Word or PDF for the Part B. Sent from AEnewjob@gmail.com. The recipient defaults to the customer's contact email and can be changed; subject and message are pre-filled with the job ID, customer, vehicle and VIN and can be edited. Nothing is sent until Wayne presses Send.
- Each email sent is logged on the job (date, recipient, files and versions), and a copy is kept in the Gmail Sent folder.

## Send to customer (via Dean)

- When a job is In review, a "Send to customer" button writes the customer email with the files attached.
- The email is written as if to the customer, addressed by name, but goes to dean@abramengineering.com.au only (Wayne is acting as Dean), who reviews, edits and forwards it. Sent from AEnewjob@gmail.com.
- Attached: the latest Part B version as Word (with an option to send it as PDF instead) and the completed CAD drawing PDF.
- Wayne sees the email before it goes and can edit it. Nothing is sent until he presses Send.
- The send is logged on the job. There is no separate status after sending; the job stays In review until Confirmed.

**Email template (placeholder, to be decided)**

> **To:** dean@abramengineering.com.au
> **Subject:** Inspection documents – {Job ID} – {Make} {Model}, VIN {VIN}
>
> Hi {Customer contact name},
>
> Thank you for engaging Abram Engineering to inspect your {Make} {Model} (VIN {VIN}, rego {Rego}) at {Site location} on {Inspection date}.
>
> Please find attached:
> - PBS Design Approval Part B – {Job ID} ({version})
> - Vehicle drawing {Drawing no.} – {Job ID}
>
> Please review the documents and let us know if you have any questions.
>
> Kind regards,
> Abram Engineering

The {fields} are filled from the job record.

## Customer confirmation and closing

1. Wayne forwards the customer's confirmation email to AEnewjob@gmail.com. The app reads it and matches it to a job in In review, by job ID in the subject, VIN, or the email thread with the customer.
2. It recognises the email as a confirmation, not a new request, so no new job is created.
3. A copy of the email (and any attachments) is saved to the job's 06 Confirmation folder.
4. The job status changes to Confirmed, and the date is logged.
5. If the app can't match the email to one job, or isn't sure it's a confirmation, it flags it for Wayne to assign instead of changing any status.
6. Wayne moves a Confirmed job to Closed with a Close job button. Closed jobs are hidden from the job list unless Show closed jobs is on.

## Existing prototypes

| Tool | Does today | Not yet covered |
| --- | --- | --- |
| AE01 drawing template (claude.ai artifact) | Rebuilds drawing AE01-911 with the AutoCAD linework and 20 editable dimensions plus title block; reads the handwritten Truck and Quad Dog field sheet (uncertain values amber); calculates lengths from chainages; checks totals; exports vector A4 PDF, SVG and a JSON job file | DXF/DWG output; other vehicle configurations |
| Part B Certifier (claude.ai artifact) | Reads the Part B .docx and evidence, gives a YES / NO / CHECK / NONE verdict per row with C5 justification, evidence quote and reason; writes C4 ticks, C5 text, VINs and inspection details. Tested on V240619 V7 PRP Item 68 O'Brien Traffic Part B + Kenworth rating letter 438512 | Tyre tables; Certifier's Declaration (left for Wayne to sign) |

## Decisions made

- Job ID starts at AE-00001.
- Every job is a PBS Part B inspection; the NHVIM is the inspection standard.
- One vehicle per job; emails about a Closed job's vehicle are flagged for Wayne to decide.
- Statuses: New, Scheduled, In progress, In review, Confirmed, Closed. No "Sent to Dean" status.
- Same-day rule: within 60 km; trips start and end at Glenhaven; usually one job a day, no fixed limit.
- Inbox: Gmail, AEnewjob@gmail.com. Storage: that account's Google Drive, Jobs folder.
- Devices: phone and tablet. The on-site stage must work fully offline.
- On site: Wayne measures the vehicle, takes the required photos and fills some Part B fields.
- NHVIM checklists: recorded on site, then produced as a report in the manual's format.
- Certifier's Declaration: Wayne signs it himself.
- Drawing template: Wayne picks from the list for now. Printed sheet: A4.
- Part B to customer: Word, with an option for PDF.
- Variation/correction summary columns: revision number, description, date.
- Invoicing: not in scope for now.

## Open questions

- [ ] What are the five Part B versions called, and what decides which one a job uses?
- [ ] Where do new Part B revisions come from (NHVR website, emailed by a client)?
- [ ] Which photos are needed for each Part B version?
- [ ] Is the variation/correction summary the same in all five Part B versions?
- [ ] Should changes Wayne makes in the app (not in Word) between versions also go in the variation/correction summary?
- [ ] Which vehicle configurations need drawing templates first, beyond Truck and Quad Dog?
- [ ] Customer email template: final wording, and whose name signs it?
- [ ] Should photos be included in the email to the customer?
