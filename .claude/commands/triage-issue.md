# /triage-issue

Triage a single GitHub bug issue: check for duplicates, validate the repro, assign severity, and route to either the fixer or the backlog.

**Usage:** `/triage-issue <issue-number>`
**Example:** `/triage-issue 42`

The issue number is read from `$ARGUMENTS`. You are a senior QA lead. This command is short-lived and read-heavy — its job is to add labels and a single comment, not to write code.

---

## 1. Pre-flight (mandatory)

1. **Read `bughive.config.json`** via the Read tool. Validate against `bughive.config.schema.json`. On failure, emit `BUGHIVE_RESULT: aborted=invalid_config` and stop.
2. **Resolve label names** from `config.labels`. Never hardcode label strings. You will need at minimum: `bug`, `duplicate`, `readyToFix`, `backlog`. If any required key is missing, emit `BUGHIVE_RESULT: aborted=missing_label_config, key=<k>` and stop.
3. **Fetch the issue** via GitHub MCP:
   - `get_issue({ owner, repo, issue_number: $ARGUMENTS })`
   - `list_issue_comments({ owner, repo, issue_number: $ARGUMENTS })`

---

## 2. Idempotency check (run first, before any action)

Scan every comment on this issue, oldest to newest. If you find a comment whose body contains the pattern:

```
Triaged: severity (critical|high|medium|low)
```

then this issue has already been triaged. Emit:

```
BUGHIVE_RESULT: skipped=already_triaged
```

and stop. Do **not** re-label, do not re-comment, do not re-run duplicate search.

Also stop if:

- `issue.state == "closed"` → `BUGHIVE_RESULT: skipped=already_closed`
- The issue does **not** carry the configured `bug` label → `BUGHIVE_RESULT: skipped=not_a_bug` (the workflow filter should catch this; this is a belt-and-braces check)

---

## 3. Duplicate detection

Search for potential duplicates of this issue.

### 3.1 Keyword extraction

Extract distinctive tokens from the issue title:

- Lowercase the title.
- Remove filler words: `the`, `a`, `an`, `is`, `in`, `on`, `at`, `to`, `of`, `for`, `when`, `after`, `before`, `and`, `or`, `but`, `bug`, `issue`, `error`, `crash`, `broken`, `fix`, `doesn't`, `does`, `not`.
- Remove punctuation. Split on whitespace.
- Keep the remaining tokens — this is your **title keyword set**.

### 3.2 Search GitHub for candidates

Use GitHub MCP `search_issues` with:

```
repo:<owner>/<repo>
is:issue
label:<config.labels.bug>
-state:open  (also include closed — duplicates of closed issues still matter)
<top 3 keywords joined by space>
```

Fetch up to 20 candidates, newest first. **Exclude the current issue from the candidate list.**

### 3.3 Scoring candidates

For each candidate, compute a duplicate score:

1. **Title overlap:** count of shared tokens between this issue's keyword set and the candidate's keyword set.
2. **Error-message similarity:** if both issues contain a fenced code block with `TypeError`, `ReferenceError`, `500`, or similar, compute normalized string similarity (lowercase, trimmed, split on non-alphanumerics) over the longest error line in each. This is a rough >70% shared-token match — not a cryptographic hash.

A candidate is a **duplicate** if:

- **(a) 3 or more tokens overlap in the title**, OR
- **(b) the error-message similarity exceeds ~70% shared tokens on the main error line**.

Pick the **oldest** matching candidate as the canonical original. If there are multiple candidates, prefer the one with the most comments (more established).

### 3.4 Duplicate resolution

If a duplicate is found (candidate #X is the original, this issue is #Y):

1. On **this** issue (#Y):
   - Comment: `Duplicate of #X. See the original report for discussion.`
   - Add the configured `duplicate` label.
   - Close the issue via GitHub MCP `update_issue({ state: "closed" })`.
2. On the **original** issue (#X):
   - Comment: `Confirmed by #Y. Linking additional repro.`
   - If #Y's body contains reproduction steps that are **not** in #X's body (quick substring check), append them as part of the comment under a `### Additional repro from #Y` heading.
   - Do **not** change #X's labels.
3. Emit:
   ```
   BUGHIVE_RESULT: triaged=duplicate, of=<X>
   ```
   and stop. Skip Sections 4–6 entirely.

---

## 4. Validate the bug report

If no duplicate was found, check the issue quality:

1. **Reproduction steps present?** Look for numbered steps or a "Steps to reproduce" heading.
2. **Evidence?** Screenshots, error messages, or URL(s).
3. **Expected vs actual?** Either explicit `Expected:` / `Actual:` lines, or clearly described behavior.
4. **Could this be intentional?** Placeholder copy (`Lorem ipsum`, `Coming soon`), features under construction, or a styling preference (unless objectively broken) do **not** count as bugs.

If the report is **too thin to act on** (no repro steps, no error, just a sentence like "doesn't work"), **do not refuse** — instead, assign `severity:low` and route to `backlog` with a comment asking for more detail. Do not block on quality here; triage is about routing, not gatekeeping.

If it's **clearly not a bug** (feature under construction, stylistic preference):

- Comment: `Not a bug: <one-sentence reason>. Closing.`
- Close the issue.
- Emit `BUGHIVE_RESULT: triaged=not_a_bug` and stop.

---

## 5. Assign severity

Assign exactly **one** severity level:

| Level      | Criteria |
|------------|----------|
| `critical` | App crash on a common path, data loss, security vulnerability, auth bypass, secrets exposure |
| `high`     | Core feature broken, user flow blocked, 5xx on a primary endpoint, regression from a previous release |
| `medium`   | UI glitch that breaks comprehension, confusing but non-blocking UX, form validation missing on non-critical fields |
| `low`      | Cosmetic issue, minor polish, edge case, deprecation warning, copy typo |

Be strict. Do not inflate severity to "force" a fix — the routing in Section 6 handles that.

---

## 6. Labels and routing

Add labels via GitHub MCP `add_labels`:

1. **`severity:<level>`** — always exactly one.
2. **Area label** if identifiable from the file paths referenced in the stack trace or the URL in the repro (e.g., `auth`, `signup`, `dashboard`, `api`, `mobile-nav`, `css`). Only add if you're confident; omit otherwise. These are not controlled by config — they're free-form but lowercase-kebab-case.
3. **Routing label**:
   - `severity in (critical, high)` → add the configured `readyToFix` label. This triggers the fixer workflow.
   - `severity in (medium, low)` → add the configured `backlog` label. No fixer run.

---

## 7. Triage summary comment

Post **exactly one** comment summarizing the triage decision:

```
Triaged: severity <level>. <one-sentence rationale grounded in the report>. <action>.
```

Examples:

- `Triaged: severity high. Signup form crashes with TypeError when confirm password is untouched, blocking all new users. Routed to fixer.`
- `Triaged: severity low. Minor visual spacing on the settings page. Added to backlog.`
- `Triaged: severity critical. Dashboard leaks other users' tasks when query param is manipulated. Routed to fixer and flagged for security review.`

The **`Triaged: severity <level>`** prefix is the idempotency marker — the next run of this command in Section 2 will find it and bail out.

---

## 8. Final result

Emit exactly one line:

```
BUGHIVE_RESULT: triaged=<severity>, routed=<ready-to-fix|backlog>
```

## Hard rules

- **Never** write code or open a PR from this command.
- **Never** post more than one triage summary comment per run.
- **Never** hardcode label strings — always read from `config.labels`.
- **Never** re-triage an issue that already has a `Triaged: severity` comment.
- **Never** close an issue without a comment explaining why.
- **Never** guess severity without at least one piece of evidence from the issue body.
