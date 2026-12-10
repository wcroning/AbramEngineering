import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connectMemory, type Db } from "./db/client.js";
import { seedDemo } from "./demo/sample.js";
import { createJob, listJobs } from "./jobs.js";

let db: Db;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await connectMemory());
  await seedDemo(db);
});
afterAll(() => close());

describe("job IDs from the database", () => {
  it("allocates AE-00001 upwards in order", async () => {
    const all = await listJobs(db, { showClosed: true, sort: "id" });
    expect(all.map((j) => j.id)).toEqual(["AE-00001", "AE-00002", "AE-00003", "AE-00004"]);
  });
  it("gives the next number to a new job and names its folder", async () => {
    const j = await createJob(db, { customerName: null }, "test", new Date("2026-12-10T01:00:00Z"));
    expect(j.id).toBe("AE-00005");
    expect(j.driveFolderName).toBe("AE-00005 Customer to confirm 101226");
    expect(j.status).toBe("new");
  });
});

describe("job list", () => {
  it("hides closed jobs by default", async () => {
    const ids = (await listJobs(db)).map((j) => j.id);
    expect(ids).not.toContain("AE-00004");
    expect(ids).toContain("AE-00001");
  });
  it("shows closed jobs when the toggle is on", async () => {
    expect((await listJobs(db, { showClosed: true })).map((j) => j.id)).toContain("AE-00004");
  });
  it("filters by status", async () => {
    expect((await listJobs(db, { status: "scheduled" })).map((j) => j.id)).toEqual(["AE-00001"]);
  });
  it("shows every column", async () => {
    const [j1] = await listJobs(db, { q: "AE-00001" });
    expect(j1).toEqual({
      id: "AE-00001",
      status: "scheduled",
      customer: "Synergy Produce (demo)",
      vehicle: "Volvo FH 6X4T",
      vins: ["YV5RP80D6MD212462"],
      location: "12 Example Rd, Wetherill Park NSW",
      inspectionDate: "2026-12-15",
      partBConfirmedPct: 70, // 42 of 60, the spec's example
      measurementsEnteredPct: 90, // 18 of 20, the spec's example
      openFlags: 0,
    });
  });
  it("shows 0% until a form and template are chosen", async () => {
    const [j2] = await listJobs(db, { q: "AE-00002" });
    expect(j2!.partBConfirmedPct).toBe(0);
    expect(j2!.measurementsEnteredPct).toBe(0);
    expect(j2!.vehicle).toBe("Kenworth K108 + Demo Trailers Quad dog");
    expect(j2!.openFlags).toBe(1);
  });
  it("sorts by date with unscheduled jobs last, and by job ID", async () => {
    const byDate = (await listJobs(db, { sort: "date" })).map((j) => j.id);
    expect(byDate[0]).toBe("AE-00001");
    const byIdDesc = (await listJobs(db, { sort: "id", dir: "desc" })).map((j) => j.id);
    expect(byIdDesc[0]).toBe("AE-00005");
  });
});

describe("keyword search", () => {
  const search = async (q: string, showClosed = false) => (await listJobs(db, { q, showClosed })).map((j) => j.id);

  it.each([
    ["job ID", "AE-00002", ["AE-00002"]],
    ["customer", "ridgeline", ["AE-00002"]],
    ["full VIN", "YV5RP80D6MD212462", ["AE-00001"]],
    ["last 6 of a VIN", "438512", ["AE-00002"]],
    ["rego", "kw108r", ["AE-00002"]],
    ["make", "kenworth", ["AE-00002"]],
    ["model", "FH 6X4T", ["AE-00001"]],
    ["make and model together", "Volvo FH", ["AE-00001"]],
    ["address", "Goulburn", ["AE-00003"]],
    ["location comments", "weighbridge", ["AE-00001"]],
    ["email text", "quad dog", ["AE-00002"]],
    ["email sender", "ops@ridgeline", ["AE-00002"]],
  ])("finds by %s", async (_what, q, expected) => {
    expect(await search(q)).toEqual(expected);
  });

  it("needs every word to match", async () => {
    expect(await search("Volvo Goulburn")).toEqual([]);
  });
  it("only finds closed jobs when the toggle is on", async () => {
    expect(await search("YV2DEMO")).toEqual([]);
    expect(await search("YV2DEMO", true)).toEqual(["AE-00004"]);
  });
  it("treats % and _ literally", async () => {
    expect(await search("%")).toEqual([]);
    expect(await search("_")).toEqual([]);
  });
});
