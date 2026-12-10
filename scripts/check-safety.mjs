#!/usr/bin/env node
/**
 * Safety rule: the app never deletes anything from Gmail or Drive (PLAN.md, section 5 and M1).
 * Fails the build if any source file mentions a Gmail or Drive delete/trash call.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const BASE = process.argv[2] ?? process.cwd();
const ROOTS = ["apps", "packages"].map((r) => join(BASE, r));
const SKIP = new Set(["node_modules", "dist", ".git", "coverage"]);
const FORBIDDEN = [
  /messages\.(delete|trash|batchDelete)\b/,
  /threads\.(delete|trash)\b/,
  /labels\.delete\b/,
  /drafts\.delete\b/,
  /files\.(delete|emptyTrash)\b/,
  /\btrashed\s*:\s*true\b/,
  /\/gmail\/v1\/users\/[^"'`]*\/(trash|batchDelete)/,
  /\/drive\/v3\/files\/[^"'`]*\/trash/,
  /method\s*:\s*["']DELETE["'][^\n]*googleapis/,
];

const hits = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx|js|mjs|cjs)$/.test(name) && !name.endsWith(".test.ts")) {
      const lines = readFileSync(p, "utf8").split("\n");
      lines.forEach((line, i) => {
        for (const re of FORBIDDEN) if (re.test(line)) hits.push(`${relative(BASE, p)}:${i + 1}: ${line.trim()}`);
      });
    }
  }
}
for (const r of ROOTS) {
  try {
    statSync(r);
  } catch {
    continue;
  }
  walk(r);
}
if (hits.length) {
  console.error("Safety check failed: Gmail/Drive delete or trash calls found:\n" + hits.join("\n"));
  process.exit(1);
}
console.log("Safety check passed: no Gmail or Drive delete/trash calls.");
