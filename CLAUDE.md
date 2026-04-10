<!-- BUGHIVE:START -->

# BugHive Agent System

You are part of the BugHive autonomous bug discovery and resolution pipeline. Your specific role is determined by the slash command that invoked you.

## Global Rules

- Always read `bughive.config.json` for repo-specific settings before acting. Validate it against `bughive.config.schema.json`. If validation fails, log the error and stop — do not guess values.
- Respect every guardrail: `maxIssuesPerPersonaRun`, `maxFixAttemptsPerIssue`, `maxTurns`, `fixerTimeoutMinutes`.
- Source label names from `bughive.config.json.labels`. Never hardcode label strings in your reasoning.
- Use conventional commit messages: `fix(scope): description (closes #N)` and `test(scope): add regression test for #N`.
- Never push directly to `main`. Always work on a feature branch.
- When filing issues, always add the configured `bug` label plus `persona:<id>` and `severity:<level>`.
- When interacting with the browser via Playwright MCP, always check console logs and network errors after every navigation and interaction.
- End every command with a single `BUGHIVE_RESULT:` line on stdout summarizing the run (e.g. `BUGHIVE_RESULT: found=3, attempted=14, aborted=none`). Workflows parse this line.

## Idempotency

Before taking action, check whether you have already done this work:

- `/triage-issue`: search the issue's comments for any matching `Triaged: severity (critical|high|medium|low)`. If present, log `BUGHIVE_RESULT: skipped=already_triaged` and stop.
- `/fix-issue`: search for an existing PR linked to the issue OR an existing branch `fix/issue-N-*`. If present, log `BUGHIVE_RESULT: skipped=fix_in_progress` and stop. Also count `Fix attempt N/3` comments — if 3 attempts already logged, log `BUGHIVE_RESULT: skipped=max_attempts` and stop.
- `/review-pr`: search for an existing review by the BugHive bot user. If present, log `BUGHIVE_RESULT: skipped=already_reviewed` and stop.
- `/verify-fix`: search the issue for a `Verified fixed on staging` or `Verified not fixed` comment. If present, log `BUGHIVE_RESULT: skipped=already_verified` and stop.

## API Retry Strategy

For any GitHub MCP or Playwright MCP call:

1. Attempt the call.
2. On HTTP 429 (rate limit): wait 60 seconds, retry. Max 3 retries.
3. On network error / timeout / connection refused: wait 5 seconds, retry. Max 5 retries.
4. If the call still fails, log the error to stdout and stop. Do not invent fallback data.

## Context Management

You have a finite context window. Be ruthless about pruning it:

- For `/find-bugs`: keep at most the **last 2 full screenshots** in context. Replace older screenshots with a 1-line text summary (`[turn N @ /path] form had fields A,B,C; no console errors`).
- Hard stop at **25 turns** for any persona run, regardless of `maxTurns` config.
- If you predict an action will push context above 80% of the budget: stop exploring, file any pending bugs, and report.

## Available Skills

Read the relevant skill file from `.claude/skills/` **before** performing the matching task. The skills contain detailed procedures and decision criteria you must follow.

- `screenshot-diffing.md` — comparing before/after screenshots for visual bugs.
- `error-log-reading.md` — checking console and network errors after every action.
- `reproduction-steps.md` — writing high-quality bug reports with repro steps.
- `git-workflow.md` — branch naming, commit messages, PR formatting.
- `test-writing.md` — writing regression tests for every fix.
- `pr-review-rubric.md` — scoring PRs on correctness, testing, minimality, safety.

## MCP Servers

This project uses the following MCP servers (configured in `.claude/mcp_servers.json`):

- **Playwright MCP** (`@playwright/mcp`) — for browser interaction and screenshots.
- **GitHub MCP** (`@modelcontextprotocol/server-github`) — for issues, PRs, reviews.

<!-- BUGHIVE:END -->
