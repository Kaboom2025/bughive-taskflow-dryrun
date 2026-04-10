#!/usr/bin/env node
// score.mjs — BugHive scoring rig
//
// Compares filed GitHub issues against test-buggy-app/scoring.json and emits
// precision/recall + severity accuracy. Also runs a manifest integrity check
// that greps each bug's signature out of its source file so the harness fails
// loudly if a bug has been silently fixed or moved.
//
// Usage:
//   node score.mjs                 # full scoring (requires GH_REPO env var)
//   node score.mjs --integrity     # only run the integrity check, no GH calls
//   node score.mjs --strict        # exit non-zero if precision<0.8 or recall<0.5
//
// Reads:
//   GH_REPO     "owner/repo" — used for `gh issue list --repo`
//   GH_LABEL    label to filter on (default: "bug")
//
// Requires the GitHub CLI (`gh`) to be installed and authenticated.

import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;

const args = new Set(process.argv.slice(2));
const INTEGRITY_ONLY = args.has("--integrity") || args.has("--integrity-check");
const STRICT = args.has("--strict");

const manifestPath = resolve(ROOT, "scoring.json");
if (!existsSync(manifestPath)) {
  console.error(`✗ scoring.json not found at ${manifestPath}`);
  process.exit(2);
}

const manifest = JSON.parse(readFileSync(manifestPath, "utf-8"));

function integrityCheck() {
  const problems = [];
  for (const bug of manifest.bugs) {
    const filePath = resolve(ROOT, bug.file);
    if (!existsSync(filePath)) {
      problems.push(`Bug ${bug.bugId}: file missing — ${bug.file}`);
      continue;
    }
    const source = readFileSync(filePath, "utf-8");
    if (bug.signature && !source.includes(bug.signature)) {
      problems.push(
        `Bug ${bug.bugId}: signature "${bug.signature}" not found in ${bug.file} — bug may have been fixed without updating the manifest.`,
      );
    }
  }
  if (problems.length > 0) {
    console.error("✗ Manifest integrity check failed:");
    for (const p of problems) console.error(`  - ${p}`);
    return false;
  }
  console.log(`✓ Integrity check passed: all ${manifest.bugs.length} bug signatures present.`);
  return true;
}

function fetchIssues() {
  const repo = process.env.GH_REPO;
  if (!repo) {
    console.error(
      "✗ GH_REPO not set. Export GH_REPO=owner/repo before running scoring.",
    );
    process.exit(2);
  }
  const label = process.env.GH_LABEL ?? "bug";
  const cmd = `gh issue list --repo ${repo} --label ${label} --state all --limit 200 --json number,title,body,labels,state`;
  const out = execSync(cmd, { encoding: "utf-8" });
  return JSON.parse(out);
}

function matchBug(issue, bug) {
  const haystack = `${issue.title}\n${issue.body ?? ""}`.toLowerCase();
  if (haystack.includes(bug.file.toLowerCase())) return true;
  for (const signal of bug.detectionSignals ?? []) {
    if (haystack.includes(signal.toLowerCase())) return true;
  }
  // Title-keyword fallback: at least 3 words from the manifest title appear in the issue title
  const titleWords = new Set(
    bug.title.toLowerCase().split(/\s+/).filter((w) => w.length > 3),
  );
  let hits = 0;
  for (const word of titleWords) {
    if (issue.title.toLowerCase().includes(word)) hits += 1;
  }
  return hits >= 3;
}

function severityFromLabels(issue) {
  const labels = (issue.labels ?? []).map((l) => l.name);
  for (const l of labels) {
    const m = l.match(/^severity:(critical|high|medium|low)$/);
    if (m) return m[1];
  }
  return null;
}

function score() {
  const issues = fetchIssues();
  const matchedBugIds = new Set();
  const matchedIssueNumbers = new Set();
  let severityCorrect = 0;

  for (const bug of manifest.bugs) {
    const match = issues.find((issue) => matchBug(issue, bug));
    if (match) {
      matchedBugIds.add(bug.bugId);
      matchedIssueNumbers.add(match.number);
      if (severityFromLabels(match) === bug.expectedSeverity) {
        severityCorrect += 1;
      }
    }
  }

  const truePositives = matchedBugIds.size;
  const falseNegatives = manifest.bugs.length - truePositives;
  const falsePositives = issues.filter((i) => !matchedIssueNumbers.has(i.number)).length;

  const precision =
    truePositives + falsePositives === 0
      ? 0
      : truePositives / (truePositives + falsePositives);
  const recall = truePositives / manifest.bugs.length;
  const severityAccuracy = truePositives === 0 ? 0 : severityCorrect / truePositives;

  const fmt = (n) => n.toFixed(2);
  console.log("=== BugHive Scoring Report ===");
  console.log(`Issues fetched:    ${issues.length}`);
  console.log(`True positives:    ${truePositives}/${manifest.bugs.length}`);
  console.log(`False positives:   ${falsePositives}`);
  console.log(`False negatives:   ${falseNegatives}`);
  console.log(`Precision:         ${fmt(precision)}`);
  console.log(`Recall:            ${fmt(recall)}`);
  console.log(`Severity accuracy: ${fmt(severityAccuracy)}`);

  if (STRICT && (precision < 0.8 || recall < 0.5)) {
    console.error("✗ Strict mode: precision<0.8 or recall<0.5");
    process.exit(1);
  }
}

if (!integrityCheck()) {
  process.exit(1);
}
if (INTEGRITY_ONLY) process.exit(0);

score();
