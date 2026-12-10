/**
 * Job status state machine (PLAN.md section 4). Shared by the server and the offline PWA.
 * New -> Scheduled -> In progress -> In review -> Confirmed -> Closed. There is no "Sent to Dean" status.
 */
export const STATUSES = ["new", "scheduled", "in_progress", "in_review", "confirmed", "closed"] as const;
export type JobStatus = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<JobStatus, string> = {
  new: "New",
  scheduled: "Scheduled",
  in_progress: "In progress",
  in_review: "In review",
  confirmed: "Confirmed",
  closed: "Closed",
};

/** What must be true for a New job to become Scheduled. */
export interface ScheduleFacts {
  inspectionDate: string | null;
  addressGeocoded: boolean;
  addressConfirmed: boolean;
  openAddressFlag: boolean;
  partBFormRevChosen: boolean;
  drawingTemplateRevChosen: boolean;
}

/** What must be true for an In progress job to become In review. */
export interface ReviewFacts {
  missingPhotos: number;
  missingMeasurements: number;
  complianceRun: boolean;
  complianceItemsUnaccepted: number;
  partBValuesUnconfirmed: number;
  drawingExported: boolean;
  partBGeneratedAfterLastConfirmation: boolean;
  openBlockingFlags: number;
  unreviewedWordEdits: number;
}

export interface JobFacts {
  schedule: ScheduleFacts;
  review: ReviewFacts;
}

export type StatusEvent =
  /** Re-evaluate automatic transitions after any change to the job. */
  | { type: "facts_changed"; facts: JobFacts }
  | { type: "start_inspection" }
  | { type: "confirmation_matched"; certain: boolean }
  | { type: "confirmation_assigned" }
  | { type: "close" }
  | { type: "reopen" };

export type TransitionResult =
  | { ok: true; from: JobStatus; to: JobStatus; changed: boolean; reason: string }
  | { ok: false; from: JobStatus; error: string };

/** Lists what still stops a New job from being Scheduled (empty when it can be scheduled). */
export function scheduleBlockers(f: ScheduleFacts): string[] {
  const out: string[] = [];
  if (!f.inspectionDate) out.push("Inspection date not entered");
  if (!f.addressGeocoded) out.push("Site address not found on the map");
  if (!f.addressConfirmed) out.push("Site address not confirmed");
  if (f.openAddressFlag) out.push("Address to confirm flag still open");
  if (!f.partBFormRevChosen) out.push("Part B form not chosen");
  if (!f.drawingTemplateRevChosen) out.push("Drawing template not chosen");
  return out;
}

/** Lists what still stops an In progress job from moving to In review. */
export function reviewBlockers(f: ReviewFacts): string[] {
  const out: string[] = [];
  if (f.missingPhotos > 0) out.push(`${f.missingPhotos} checklist photo(s) missing`);
  if (f.missingMeasurements > 0) out.push(`${f.missingMeasurements} measurement(s) missing`);
  if (!f.complianceRun) out.push("Compliance check not run");
  if (f.complianceItemsUnaccepted > 0) out.push(`${f.complianceItemsUnaccepted} compliance item(s) not accepted`);
  if (f.partBValuesUnconfirmed > 0) out.push(`${f.partBValuesUnconfirmed} Part B value(s) not confirmed`);
  if (!f.drawingExported) out.push("Drawing PDF not exported");
  if (!f.partBGeneratedAfterLastConfirmation) out.push("Part B not generated since the last confirmation");
  if (f.openBlockingFlags > 0) out.push(`${f.openBlockingFlags} blocking flag(s) open`);
  if (f.unreviewedWordEdits > 0) out.push(`${f.unreviewedWordEdits} Word edit(s) not reviewed`);
  return out;
}

const stay = (s: JobStatus, reason: string): TransitionResult => ({ ok: true, from: s, to: s, changed: false, reason });
const move = (from: JobStatus, to: JobStatus, reason: string): TransitionResult => ({ ok: true, from, to, changed: true, reason });
const refuse = (from: JobStatus, error: string): TransitionResult => ({ ok: false, from, error });

/** The only place a job's status is decided. Pure: no I/O, no clock. */
export function transition(current: JobStatus, event: StatusEvent): TransitionResult {
  switch (event.type) {
    case "facts_changed": {
      const { schedule, review } = event.facts;
      if (current === "new") {
        return scheduleBlockers(schedule).length === 0
          ? move("new", "scheduled", "Date, confirmed location, Part B form and drawing template all set")
          : stay("new", "Not ready to schedule");
      }
      if (current === "scheduled") {
        return scheduleBlockers(schedule).length > 0
          ? move("scheduled", "new", `Scheduling details removed: ${scheduleBlockers(schedule).join("; ")}`)
          : stay("scheduled", "Still scheduled");
      }
      if (current === "in_progress") {
        return reviewBlockers(review).length === 0
          ? move("in_progress", "in_review", "All details entered and confirmed")
          : stay("in_progress", "Details still outstanding");
      }
      // In review and later never move on facts alone (PLAN.md Q5: a later change raises a flag instead).
      return stay(current, "No automatic change from this status");
    }
    case "start_inspection":
      return current === "scheduled"
        ? move("scheduled", "in_progress", "Start inspection pressed")
        : refuse(current, "Start inspection is only available on a Scheduled job");
    case "confirmation_matched":
      if (current !== "in_review") return refuse(current, "A confirmation can only confirm a job that is In review");
      return event.certain
        ? move("in_review", "confirmed", "Customer confirmation email matched")
        : refuse(current, "Confirmation match is uncertain: flag it for Dean instead");
    case "confirmation_assigned":
      return current === "in_review"
        ? move("in_review", "confirmed", "Dean assigned the confirmation email to this job")
        : refuse(current, "A confirmation can only confirm a job that is In review");
    case "close":
      return current === "confirmed"
        ? move("confirmed", "closed", "Close job pressed")
        : refuse(current, "Only a Confirmed job can be closed");
    case "reopen":
      return current === "closed"
        ? move("closed", "in_review", "Dean reopened the closed job")
        : refuse(current, "Only a Closed job can be reopened");
  }
}

export const EMPTY_SCHEDULE_FACTS: ScheduleFacts = {
  inspectionDate: null,
  addressGeocoded: false,
  addressConfirmed: false,
  openAddressFlag: false,
  partBFormRevChosen: false,
  drawingTemplateRevChosen: false,
};

export const EMPTY_REVIEW_FACTS: ReviewFacts = {
  missingPhotos: 0,
  missingMeasurements: 0,
  complianceRun: false,
  complianceItemsUnaccepted: 0,
  partBValuesUnconfirmed: 0,
  drawingExported: false,
  partBGeneratedAfterLastConfirmation: false,
  openBlockingFlags: 0,
  unreviewedWordEdits: 0,
};
