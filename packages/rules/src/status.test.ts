import { describe, expect, it } from "vitest";
import {
  EMPTY_REVIEW_FACTS,
  EMPTY_SCHEDULE_FACTS,
  STATUSES,
  type JobFacts,
  type JobStatus,
  type ReviewFacts,
  type ScheduleFacts,
  type StatusEvent,
  reviewBlockers,
  scheduleBlockers,
  transition,
} from "./status.js";

const readySchedule: ScheduleFacts = {
  inspectionDate: "2026-12-15",
  addressGeocoded: true,
  addressConfirmed: true,
  openAddressFlag: false,
  partBFormRevChosen: true,
  drawingTemplateRevChosen: true,
};
const readyReview: ReviewFacts = {
  missingPhotos: 0,
  missingMeasurements: 0,
  complianceRun: true,
  complianceItemsUnaccepted: 0,
  partBValuesUnconfirmed: 0,
  drawingExported: true,
  partBGeneratedAfterLastConfirmation: true,
  openBlockingFlags: 0,
  unreviewedWordEdits: 0,
};
const facts = (schedule: ScheduleFacts, review: ReviewFacts = EMPTY_REVIEW_FACTS): StatusEvent => ({
  type: "facts_changed",
  facts: { schedule, review } satisfies JobFacts,
});

describe("New -> Scheduled", () => {
  it("moves when date, confirmed geocoded address, form and template are all set", () => {
    expect(transition("new", facts(readySchedule))).toMatchObject({ ok: true, to: "scheduled", changed: true });
  });

  it.each(Object.keys(readySchedule) as (keyof ScheduleFacts)[])("stays New when %s is missing", (key) => {
    const broken: ScheduleFacts = {
      ...readySchedule,
      [key]: key === "inspectionDate" ? null : key === "openAddressFlag" ? true : false,
    };
    expect(scheduleBlockers(broken)).toHaveLength(1);
    expect(transition("new", facts(broken))).toMatchObject({ ok: true, to: "new", changed: false });
  });

  it("lists every blocker on an empty job", () => {
    expect(scheduleBlockers(EMPTY_SCHEDULE_FACTS)).toHaveLength(5);
  });
});

describe("Scheduled -> New", () => {
  it("drops back when the date is cleared", () => {
    const r = transition("scheduled", facts({ ...readySchedule, inspectionDate: null }));
    expect(r).toMatchObject({ ok: true, to: "new", changed: true });
  });
  it("stays Scheduled while everything is still set", () => {
    expect(transition("scheduled", facts(readySchedule))).toMatchObject({ to: "scheduled", changed: false });
  });
});

describe("Start inspection", () => {
  it("moves Scheduled to In progress", () => {
    expect(transition("scheduled", { type: "start_inspection" })).toMatchObject({ ok: true, to: "in_progress" });
  });
  it.each(STATUSES.filter((s) => s !== "scheduled"))("is refused from %s", (s) => {
    expect(transition(s, { type: "start_inspection" }).ok).toBe(false);
  });
  it("never happens automatically, even when ready", () => {
    expect(transition("scheduled", facts(readySchedule, readyReview))).toMatchObject({ to: "scheduled" });
  });
});

describe("In progress -> In review", () => {
  it("moves when all details are entered and confirmed", () => {
    expect(transition("in_progress", facts(readySchedule, readyReview))).toMatchObject({ to: "in_review", changed: true });
  });
  it.each(Object.keys(readyReview) as (keyof ReviewFacts)[])("stays In progress when %s is not done", (key) => {
    const v = readyReview[key];
    const broken: ReviewFacts = { ...readyReview, [key]: typeof v === "boolean" ? false : 1 };
    expect(reviewBlockers(broken)).toHaveLength(1);
    expect(transition("in_progress", facts(readySchedule, broken))).toMatchObject({ to: "in_progress", changed: false });
  });
});

describe("Later statuses never move on facts alone", () => {
  it.each(["in_review", "confirmed", "closed"] as JobStatus[])("%s stays put", (s) => {
    expect(transition(s, facts(EMPTY_SCHEDULE_FACTS))).toMatchObject({ to: s, changed: false });
  });
});

describe("Confirmation", () => {
  it("a certain match confirms an In review job", () => {
    expect(transition("in_review", { type: "confirmation_matched", certain: true })).toMatchObject({ to: "confirmed" });
  });
  it("an uncertain match is refused (flag instead)", () => {
    expect(transition("in_review", { type: "confirmation_matched", certain: false }).ok).toBe(false);
  });
  it("Dean can assign a flagged confirmation", () => {
    expect(transition("in_review", { type: "confirmation_assigned" })).toMatchObject({ to: "confirmed" });
  });
  it.each(STATUSES.filter((s) => s !== "in_review"))("cannot confirm a %s job", (s) => {
    expect(transition(s, { type: "confirmation_matched", certain: true }).ok).toBe(false);
    expect(transition(s, { type: "confirmation_assigned" }).ok).toBe(false);
  });
});

describe("Close and reopen", () => {
  it("closes a Confirmed job", () => {
    expect(transition("confirmed", { type: "close" })).toMatchObject({ to: "closed" });
  });
  it.each(STATUSES.filter((s) => s !== "confirmed"))("cannot close a %s job", (s) => {
    expect(transition(s, { type: "close" }).ok).toBe(false);
  });
  it("reopens a Closed job to In review", () => {
    expect(transition("closed", { type: "reopen" })).toMatchObject({ to: "in_review" });
  });
  it.each(STATUSES.filter((s) => s !== "closed"))("cannot reopen a %s job", (s) => {
    expect(transition(s, { type: "reopen" }).ok).toBe(false);
  });
});

describe("No illegal jumps", () => {
  it("no event ever produces a Sent to Dean or skipped status", () => {
    const events: StatusEvent[] = [
      facts(readySchedule, readyReview),
      facts(EMPTY_SCHEDULE_FACTS),
      { type: "start_inspection" },
      { type: "confirmation_matched", certain: true },
      { type: "confirmation_assigned" },
      { type: "close" },
      { type: "reopen" },
    ];
    const allowed = new Set([
      "new>scheduled",
      "scheduled>new",
      "scheduled>in_progress",
      "in_progress>in_review",
      "in_review>confirmed",
      "confirmed>closed",
      "closed>in_review",
    ]);
    for (const s of STATUSES) {
      for (const e of events) {
        const r = transition(s, e);
        if (r.ok && r.changed) expect(allowed.has(`${r.from}>${r.to}`)).toBe(true);
      }
    }
  });
});
