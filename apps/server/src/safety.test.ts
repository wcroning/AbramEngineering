import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const script = fileURLToPath(new URL("../../../scripts/check-safety.mjs", import.meta.url));
const repo = fileURLToPath(new URL("../../../", import.meta.url));
const run = (base: string) => {
  try {
    execFileSync("node", [script, base], { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
};

describe("never delete from Gmail or Drive", () => {
  it("the codebase has no delete or trash calls", () => {
    expect(run(repo)).toBe(true);
  });
  it.each([
    "await gmail.users.messages.trash({ userId: 'me', id })",
    "await gmail.users.messages.delete({ userId: 'me', id })",
    "await drive.files.delete({ fileId })",
    "await drive.files.update({ fileId, requestBody: { trashed: true } })",
  ])("the check catches: %s", (line) => {
    const dir = mkdtempSync(join(tmpdir(), "safety-"));
    mkdirSync(join(dir, "apps"));
    writeFileSync(join(dir, "apps", "bad.ts"), line + "\n");
    expect(run(dir)).toBe(false);
  });
});
