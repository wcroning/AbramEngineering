/**
 * Data model (PLAN.md section 3). Nothing is hard-deleted: records are archived and every change
 * writes an audit_event. Milestone 1 uses job, customer, vehicle_unit, field_value, flag, email,
 * audit_event, the library tables and the auth tables; the rest are in place for later milestones.
 */

import {

  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgSequence,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true });
const created = () => ts("created_at").notNull().defaultNow();
const updated = () => ts("updated_at").notNull().defaultNow();

export const jobStatus = pgEnum("job_status", ["new", "scheduled", "in_progress", "in_review", "confirmed", "closed"]);
export const valueStatus = pgEnum("value_status", ["not_checked", "confirmed", "changed"]);
export const candidateDecision = pgEnum("candidate_decision", ["pending", "accepted", "rejected"]);
export const flagStatus = pgEnum("flag_status", ["open", "cleared"]);
export const unitRole = pgEnum("unit_role", ["prime_mover", "rigid_truck", "trailer", "dolly"]);
export const suggestion = pgEnum("suggestion", ["meets", "does_not_meet", "check", "no_evidence"]);
export const checklistResult = pgEnum("checklist_result", ["pass", "fail", "na"]);

/** Job IDs are AE- plus this sequence; a number is never reused. */
export const jobSeq = pgSequence("job_seq", { startWith: 1, increment: 1 });

// ---------- Core ----------

export const customer = pgTable("customer", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  abn: text("abn"),
  contactName: text("contact_name"),
  email: text("email"),
  phone: text("phone"),
  billingAddress: text("billing_address"),
  archivedAt: ts("archived_at"),
  createdAt: created(),
  updatedAt: updated(),
});

export const customerMatchKey = pgTable(
  "customer_match_key",
  {
    id: serial("id").primaryKey(),
    customerId: integer("customer_id").notNull().references(() => customer.id),
    kind: text("kind", { enum: ["email", "domain"] }).notNull(),
    value: text("value").notNull(),
    createdAt: created(),
  },
  (t) => [uniqueIndex("customer_match_key_kind_value").on(t.kind, t.value)],
);

export const partBForm = pgTable("part_b_form", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: created(),
});

export const partBFormRev = pgTable("part_b_form_rev", {
  id: serial("id").primaryKey(),
  formId: integer("form_id").notNull().references(() => partBForm.id),
  revision: text("revision").notNull(),
  revisionDate: date("revision_date"),
  driveFileId: text("drive_file_id"),
  /** Parsed row map (A1/A2/A3 rows by C1-C5), filled in milestone 7. */
  rowMap: jsonb("row_map"),
  photoChecklist: jsonb("photo_checklist").$type<string[]>(),
  /** Number of Part B fields on this form: the denominator of "% Part B fields confirmed". */
  fieldCount: integer("field_count").notNull().default(0),
  createdAt: created(),
});

export const drawingTemplate = pgTable("drawing_template", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  configuration: text("configuration"),
  createdAt: created(),
});

export const drawingTemplateRev = pgTable("drawing_template_rev", {
  id: serial("id").primaryKey(),
  templateId: integer("template_id").notNull().references(() => drawingTemplate.id),
  revision: text("revision").notNull(),
  definition: jsonb("definition"),
  /** Number of measurement fields: the denominator of "% measurements entered". */
  fieldCount: integer("field_count").notNull().default(0),
  createdAt: created(),
});

export const job = pgTable(
  "job",
  {
    id: text("id").primaryKey(), // AE-00001
    seq: integer("seq").notNull().unique(),
    status: jobStatus("status").notNull().default("new"),
    inspectionType: text("inspection_type").notNull().default("PBS Part B"),
    customerId: integer("customer_id").references(() => customer.id),
    partBFormRevId: integer("part_b_form_rev_id").references(() => partBFormRev.id),
    drawingTemplateRevId: integer("drawing_template_rev_id").references(() => drawingTemplateRev.id),
    inspectionDate: date("inspection_date"),
    inspectionTime: text("inspection_time"),
    siteAddress: text("site_address"),
    siteLat: doublePrecision("site_lat"),
    siteLng: doublePrecision("site_lng"),
    addressConfirmedAt: ts("address_confirmed_at"),
    siteContact: text("site_contact"),
    preferredDateText: text("preferred_date_text"),
    locationComments: text("location_comments"),
    driveFolderId: text("drive_folder_id"),
    driveFolderName: text("drive_folder_name"),
    /** Jobs split from one email covering several combinations share a group. */
    groupId: text("group_id"),
    receivedAt: ts("received_at"),
    startedAt: ts("started_at"),
    inReviewAt: ts("in_review_at"),
    confirmedAt: ts("confirmed_at"),
    closedAt: ts("closed_at"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("job_status_idx").on(t.status), index("job_inspection_date_idx").on(t.inspectionDate)],
);

/** One job = one combination; each unit (truck, trailers) carries its own VIN and rego. */
export const vehicleUnit = pgTable(
  "vehicle_unit",
  {
    id: serial("id").primaryKey(),
    jobId: text("job_id").notNull().references(() => job.id),
    position: integer("position").notNull().default(0),
    role: unitRole("role"),
    make: text("make"),
    model: text("model"),
    vin: text("vin"),
    rego: text("rego"),
    dateOfManufacture: text("date_of_manufacture"),
    configuration: text("configuration"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("vehicle_unit_job_idx").on(t.jobId), index("vehicle_unit_vin_idx").on(t.vin)],
);

export const source = pgTable("source", {
  id: serial("id").primaryKey(),
  kind: text("kind", { enum: ["email_body", "file_page", "photo", "drawing_field", "manual"] }).notNull(),
  fileId: integer("file_id"),
  page: integer("page"),
  quote: text("quote"),
  bbox: jsonb("bbox"),
  createdAt: created(),
});

/** The single store of every accepted value on a job (e.g. "partb.A1-7.c5", "drawing.wb"). */
export const fieldValue = pgTable(
  "field_value",
  {
    id: serial("id").primaryKey(),
    jobId: text("job_id").notNull().references(() => job.id),
    key: text("key").notNull(),
    value: text("value"),
    unit: text("unit"),
    status: valueStatus("status").notNull().default("not_checked"),
    originalValue: text("original_value"),
    sourceId: integer("source_id").references(() => source.id),
    version: integer("version").notNull().default(1),
    confirmedAt: ts("confirmed_at"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [uniqueIndex("field_value_job_key").on(t.jobId, t.key)],
);

/** A proposed value that has not been accepted. Never applied without Dean's decision. */
export const fieldCandidate = pgTable("field_candidate", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull().references(() => job.id),
  fieldKey: text("field_key").notNull(),
  value: text("value"),
  rawText: text("raw_text"),
  rawUnit: text("raw_unit"),
  confidence: real("confidence"),
  sourceId: integer("source_id").references(() => source.id),
  reason: text("reason", {
    enum: ["new_email", "photo_read", "handwriting_read", "word_edit", "letter_read", "device_conflict"],
  }).notNull(),
  decision: candidateDecision("decision").notNull().default("pending"),
  decidedAt: ts("decided_at"),
  createdAt: created(),
});

export const flag = pgTable(
  "flag",
  {
    id: serial("id").primaryKey(),
    jobId: text("job_id").references(() => job.id),
    emailId: integer("email_id"),
    type: text("type").notNull(),
    payload: jsonb("payload"),
    blocking: boolean("blocking").notNull().default(false),
    status: flagStatus("status").notNull().default("open"),
    clearedAt: ts("cleared_at"),
    createdAt: created(),
  },
  (t) => [index("flag_job_idx").on(t.jobId), index("flag_status_idx").on(t.status)],
);

export const auditEvent = pgTable(
  "audit_event",
  {
    id: serial("id").primaryKey(),
    jobId: text("job_id"),
    actor: text("actor").notNull(), // an email address, or "system"
    action: text("action").notNull(),
    before: jsonb("before"),
    after: jsonb("after"),
    at: ts("at").notNull().defaultNow(),
  },
  (t) => [index("audit_job_idx").on(t.jobId)],
);

// ---------- Mail and files ----------

export const email = pgTable(
  "email",
  {
    id: serial("id").primaryKey(),
    gmailMessageId: text("gmail_message_id").notNull().unique(),
    gmailThreadId: text("gmail_thread_id"),
    forwardedBy: text("forwarded_by"),
    originalFrom: text("original_from"),
    originalFromName: text("original_from_name"),
    originalDate: ts("original_date"),
    subject: text("subject"),
    bodyText: text("body_text"),
    kind: text("kind", { enum: ["request", "confirmation", "unknown"] }).notNull().default("unknown"),
    jobIds: jsonb("job_ids").$type<string[]>(),
    matchRule: text("match_rule"),
    matchConfidence: real("match_confidence"),
    processedLabelAt: ts("processed_label_at"),
    createdAt: created(),
  },
);

export const file = pgTable("file", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").references(() => job.id),
  driveFileId: text("drive_file_id"),
  folder: text("folder"),
  name: text("name").notNull(),
  originalName: text("original_name"),
  mime: text("mime"),
  sha256: text("sha256"),
  kind: text("kind").notNull(),
  createdAt: created(),
});

export const emailSent = pgTable("email_sent", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull().references(() => job.id),
  to: text("to").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  files: jsonb("files"),
  gmailMessageId: text("gmail_message_id"),
  sentAt: ts("sent_at").notNull().defaultNow(),
});

// ---------- Site capture ----------

export const photo = pgTable("photo", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull().references(() => job.id),
  checklistItem: text("checklist_item"),
  customLabel: text("custom_label"),
  seq: integer("seq").notNull(),
  fileId: integer("file_id").references(() => file.id),
  originalFilename: text("original_filename"),
  takenAt: ts("taken_at"),
  gps: jsonb("gps"),
  origin: text("origin", { enum: ["camera", "upload"] }).notNull(),
  dateMismatch: boolean("date_mismatch").notNull().default(false),
  createdAt: created(),
});

export const nhvimResult = pgTable("nhvim_result", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull().references(() => job.id),
  vehicleUnitId: integer("vehicle_unit_id").references(() => vehicleUnit.id),
  checklist: text("checklist").notNull(),
  itemNo: integer("item_no").notNull(),
  result: checklistResult("result").notNull(),
  reasonRef: text("reason_ref"),
  note: text("note"),
  photoId: integer("photo_id").references(() => photo.id),
  createdAt: created(),
  updatedAt: updated(),
});

// ---------- Compliance and documents ----------

export const complianceItem = pgTable("compliance_item", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull().references(() => job.id),
  runAt: ts("run_at").notNull(),
  requirementKind: text("requirement_kind", { enum: ["c3_row", "nhvim_item", "section16", "consistency"] }).notNull(),
  ref: text("ref").notNull(),
  required: text("required"),
  recorded: text("recorded"),
  sourceIds: jsonb("source_ids").$type<number[]>(),
  suggestion: suggestion("suggestion").notNull(),
  decision: suggestion("decision"),
  comment: text("comment"),
  acceptedAt: ts("accepted_at"),
});

export const partBVersion = pgTable(
  "part_b_version",
  {
    id: serial("id").primaryKey(),
    jobId: text("job_id").notNull().references(() => job.id),
    n: integer("n").notNull(),
    driveFileId: text("drive_file_id"),
    name: text("name").notNull(),
    generatedAt: ts("generated_at").notNull().defaultNow(),
    snapshot: jsonb("snapshot"),
    sha256: text("sha256"),
    lastSeenDriveMd5: text("last_seen_drive_md5"),
    changesSincePrevious: jsonb("changes_since_previous"),
    sourceOfChange: text("source_of_change", { enum: ["app", "manual_edit"] }).notNull().default("app"),
  },
  (t) => [uniqueIndex("part_b_version_job_n").on(t.jobId, t.n)],
);

export const variationEntry = pgTable("variation_entry", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull().references(() => job.id),
  revision: text("revision").notNull(),
  description: text("description").notNull(),
  date: date("date").notNull(),
  createdAt: created(),
});

export const wordEdit = pgTable("word_edit", {
  id: serial("id").primaryKey(),
  partBVersionId: integer("part_b_version_id").notNull().references(() => partBVersion.id),
  rowOrField: text("row_or_field").notNull(),
  appValue: text("app_value"),
  fileValue: text("file_value"),
  decision: candidateDecision("decision").notNull().default("pending"),
  reason: text("reason"),
  variationEntryId: integer("variation_entry_id").references(() => variationEntry.id),
  createdAt: created(),
});

export const scheduleRecommendation = pgTable("schedule_recommendation", {
  id: serial("id").primaryKey(),
  jobId: text("job_id").notNull().references(() => job.id),
  otherJobId: text("other_job_id").notNull().references(() => job.id),
  date: date("date").notNull(),
  distanceKm: real("distance_km").notNull(),
  status: text("status", { enum: ["open", "accepted", "dismissed"] }).notNull().default("open"),
  createdAt: created(),
});

// ---------- Auth ----------

export const appSession = pgTable("app_session", {
  id: serial("id").primaryKey(),
  tokenHash: text("token_hash").notNull().unique(),
  email: text("email").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: created(),
});

/** The one Google grant for the mailbox account. The refresh token is stored encrypted. */
export const googleCredential = pgTable("google_credential", {
  id: serial("id").primaryKey(),
  account: text("account").notNull().unique(),
  scopes: jsonb("scopes").$type<string[]>().notNull(),
  refreshTokenEnc: text("refresh_token_enc").notNull(),
  grantedBy: text("granted_by").notNull(),
  grantedAt: ts("granted_at").notNull().defaultNow(),
  lastError: text("last_error"),
});

export const oauthState = pgTable("oauth_state", {
  state: text("state").primaryKey(),
  purpose: text("purpose", { enum: ["login", "mailbox"] }).notNull(),
  email: text("email"),
  expiresAt: ts("expires_at").notNull(),
});

