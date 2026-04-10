#!/usr/bin/env node
// reset-harness.mjs — Restore the BugHive test harness to a clean baseline.
//
// What it does:
//   1. Closes all open issues with the `bug` label (via `gh issue close`)
//   2. Closes all open PRs authored by github-actions[bot]
//   3. Resets the working tree to the `harness-baseline` git tag (HARD reset)
//
// Required env: GH_REPO=owner/repo
// Required tools: gh, git
//
// Usage:
//   node reset-harness.mjs               # interactive — asks for confirmation
//   node reset-harness.mjs --yes         # skip confirmation
//   node reset-harness.mjs --no-git      # only close GH issues/PRs, do not git reset

import { execSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

const args = new Set(process.argv.slice(2));
const SKIP_CONFIRM = args.has("--yes") || args.has("-y");
const SKIP_GIT = args.has("--no-git");
const REPO = process.env.GH_REPO;
const BASELINE_TAG = process.env.HARNESS_BASELINE ?? "harness-baseline";

if (!REPO && !SKIP_GIT) {
  console.error("⚠  GH_REPO not set — skipping GitHub cleanup. Use --no-git to silence this warning.");
}

async function confirm(prompt) {
  if (SKIP_CONFIRM) return true;
  const rl = createInterface({ input: stdin, output: stdout });
  const answer = await rl.question(`${prompt} [y/N] `);
  rl.close();
  return answer.trim().toLowerCase() === "y";
}

function gh(cmd) {
  return execSync(`gh ${cmd}`, { encoding: "utf-8" });
}

function git(cmd) {
  return execSync(`git ${cmd}`, { encoding: "utf-8" });
}

async function closeIssues() {
  if (!REPO) return;
  console.log(`→ Listing open bug-labeled issues in ${REPO}...`);
  const raw = gh(`issue list --repo ${REPO} --label bug --state open --limit 200 --json number,title`);
  const issues = JSON.parse(raw);
  if (issues.length === 0) {
    console.log("  (none)");
    return;
  }
  for (const issue of issues) {
    console.log(`  - closing #${issue.number}: ${issue.title}`);
    gh(`issue close ${issue.number} --repo ${REPO} --comment "harness reset"`);
  }
}

async function closeBotPRs() {
  if (!REPO) return;
  console.log(`→ Listing open PRs from github-actions[bot] in ${REPO}...`);
  const raw = gh(`pr list --repo ${REPO} --state open --limit 200 --json number,title,author`);
  const prs = JSON.parse(raw).filter(
    (p) => p.author?.login === "github-actions[bot]" || p.author?.login === "app/github-actions",
  );
  if (prs.length === 0) {
    console.log("  (none)");
    return;
  }
  for (const pr of prs) {
    console.log(`  - closing PR #${pr.number}: ${pr.title}`);
    gh(`pr close ${pr.number} --repo ${REPO} --comment "harness reset"`);
  }
}

function gitReset() {
  if (SKIP_GIT) return;
  console.log(`→ Resetting working tree to tag ${BASELINE_TAG}...`);
  try {
    git(`rev-parse ${BASELINE_TAG}`);
  } catch {
    console.error(`✗ Tag ${BASELINE_TAG} not found. Create it first: git tag ${BASELINE_TAG}`);
    process.exit(2);
  }
  git(`reset --hard ${BASELINE_TAG}`);
  git("clean -fd");
  console.log("  ✓ working tree reset");
}

async function main() {
  console.log("=== BugHive Harness Reset ===");
  console.log(`Repo:    ${REPO ?? "<unset>"}`);
  console.log(`Baseline tag: ${BASELINE_TAG}`);
  console.log(`Git reset:    ${SKIP_GIT ? "skipped" : "yes"}`);

  const ok = await confirm("This will close issues, close bot PRs, and HARD reset git. Continue?");
  if (!ok) {
    console.log("Aborted.");
    return;
  }

  await closeIssues();
  await closeBotPRs();
  gitReset();
  console.log("✓ Reset complete.");
}

main().catch((err) => {
  console.error("✗ Reset failed:", err.message ?? err);
  process.exit(1);
});
