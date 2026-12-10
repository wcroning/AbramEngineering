import { describe, expect, it } from "vitest";
import { compareJobIds, findJobIds, formatJobId, parseJobId } from "./ids.js";
import {
  JOB_SUBFOLDERS,
  jobFolderName,
  nextPartBVersion,
  nextPhotoNumber,
  parsePartBFileName,
  partBFileName,
  photoFileName,
  safeName,
} from "./naming.js";
import { ddmmyy } from "./dates.js";

describe("Job IDs", () => {
  it("starts at AE-00001 and counts up", () => {
    expect(formatJobId(1)).toBe("AE-00001");
    expect(formatJobId(2)).toBe("AE-00002");
    expect(formatJobId(99999)).toBe("AE-99999");
    expect(formatJobId(100000)).toBe("AE-100000");
  });
  it("rejects zero, negatives and fractions", () => {
    expect(() => formatJobId(0)).toThrow();
    expect(() => formatJobId(-1)).toThrow();
    expect(() => formatJobId(1.5)).toThrow();
  });
  it("parses and round-trips", () => {
    expect(parseJobId("AE-00042")).toBe(42);
    expect(parseJobId("ae-00042")).toBe(42);
    expect(parseJobId("AE-42")).toBeNull();
    expect(parseJobId("XX-00042")).toBeNull();
  });
  it("sorts numerically past AE-99999", () => {
    const ids = ["AE-100000", "AE-00002", "AE-99999", "AE-00010"];
    expect([...ids].sort(compareJobIds)).toEqual(["AE-00002", "AE-00010", "AE-99999", "AE-100000"]);
  });
  it("finds job IDs in an email subject", () => {
    expect(findJobIds("Fwd: Re: AE-00012 inspection docs")).toEqual(["AE-00012"]);
    expect(findJobIds("Job ae 00007 and AE-00012")).toEqual(["AE-00007", "AE-00012"]);
    expect(findJobIds("Order 12345")).toEqual([]);
  });
});

describe("Sydney dates", () => {
  it("formats ddmmyy", () => {
    expect(ddmmyy(new Date("2026-12-10T01:00:00Z"))).toBe("101226");
  });
  it("uses the Sydney day, not UTC, at midnight edges", () => {
    // 13:30 UTC on 9 Dec is 00:30 on 10 Dec in Sydney (UTC+11 in summer)
    expect(ddmmyy(new Date("2026-12-09T13:30:00Z"))).toBe("101226");
    // 12:59 UTC on 9 Dec is 23:59 on 9 Dec in Sydney
    expect(ddmmyy(new Date("2026-12-09T12:59:00Z"))).toBe("091226");
    // Winter (UTC+10): 14:00 UTC on 30 Jun is 00:00 on 1 Jul
    expect(ddmmyy(new Date("2026-06-30T14:00:00Z"))).toBe("010726");
  });
});

describe("Job folder names", () => {
  const created = new Date("2026-12-10T01:00:00Z");
  it("matches the spec example", () => {
    expect(jobFolderName("AE-00001", "Synergy Produce", created)).toBe("AE-00001 Synergy Produce 101226");
  });
  it("uses a placeholder while the customer is to confirm", () => {
    expect(jobFolderName("AE-00003", null, created)).toBe("AE-00003 Customer to confirm 101226");
    expect(jobFolderName("AE-00003", "   ", created)).toBe("AE-00003 Customer to confirm 101226");
  });
  it("cleans characters Drive for desktop cannot sync", () => {
    expect(jobFolderName("AE-00004", 'Smith/Jones: "Haulage" Pty Ltd', created)).toBe(
      "AE-00004 Smith-Jones- -Haulage- Pty Ltd 101226",
    );
    expect(safeName("  A   B  ")).toBe("A B");
  });
  it("has the six subfolders in order", () => {
    expect(JOB_SUBFOLDERS).toEqual(["01 Request", "02 Site", "03 Drawings", "04 Part B", "05 Issued", "06 Confirmation"]);
  });
});

describe("Photo names", () => {
  it("matches the spec examples", () => {
    expect(photoFileName("AE-00001", "Compliance plate", 1)).toBe("AE-00001 Compliance plate 01.jpg");
    expect(photoFileName("AE-00001", "VIN plate", 1)).toBe("AE-00001 VIN plate 01.jpg");
    expect(photoFileName("AE-00001", "Field sheet", 1)).toBe("AE-00001 Field sheet 01.jpg");
  });
  it("numbers several photos of one item and goes past 99", () => {
    expect(nextPhotoNumber([])).toBe(1);
    expect(nextPhotoNumber([1, 2])).toBe(3);
    expect(nextPhotoNumber([1, 3])).toBe(4);
    expect(photoFileName("AE-00001", "Drawbar", 12)).toBe("AE-00001 Drawbar 12.jpg");
    expect(photoFileName("AE-00001", "Drawbar", 100)).toBe("AE-00001 Drawbar 100.jpg");
  });
  it("requires a label", () => {
    expect(() => photoFileName("AE-00001", " / ", 1)).not.toThrow();
    expect(() => photoFileName("AE-00001", "  ", 1)).toThrow();
  });
});

describe("Part B version names", () => {
  const at = new Date("2026-12-10T01:00:00Z");
  it("matches the spec", () => {
    expect(partBFileName("AE-00001", 1, at)).toBe("AE-00001 Part B v01 101226.docx");
    expect(partBFileName("AE-00001", 2, at, "pdf")).toBe("AE-00001 Part B v02 101226.pdf");
    expect(partBFileName("AE-00001", 10, at)).toBe("AE-00001 Part B v10 101226.docx");
  });
  it("only counts up and never reuses a number", () => {
    expect(nextPartBVersion([])).toBe(1);
    expect(nextPartBVersion([1, 2, 3])).toBe(4);
    expect(nextPartBVersion([2, 1])).toBe(3);
  });
  it("parses its own names", () => {
    expect(parsePartBFileName("AE-00001 Part B v03 101226.docx")).toEqual({ jobId: "AE-00001", version: 3, date: "101226" });
    expect(parsePartBFileName("AE-00001 Part B final.docx")).toBeNull();
  });
});
