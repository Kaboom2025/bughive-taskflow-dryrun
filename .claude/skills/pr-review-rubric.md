# Skill: PR Review Rubric

**Version:** 1.0.0
**Read this before:** running `/review-pr`.

Every BugHive PR is scored against this rubric. The rubric is deterministic — same PR, same score — so the fixer agent can learn from the output and the review record is auditable.

## Scoring scale

Every dimension is scored **0, 1, or 2**:

- **0 — Fail.** Blocks merge. The PR has a concrete defect in this dimension.
- **1 — Acceptable.** Minor issues worth commenting on but not blocking.
- **2 — Excellent.** No issues in this dimension.

Do **not** invent in-between scores (0.5, 1.5). If in doubt between two scores, pick the lower one and explain in the review.

## Dimensions and weights

| Dimension    | Weight | Max contribution |
|--------------|--------|------------------|
| CORRECTNESS  | 3×     | 6                |
| TESTING      | 3×     | 6                |
| MINIMALITY   | 2×     | 4                |
| SAFETY       | 2×     | 4                |
| STYLE        | 1×     | 2                |
| **Total**    |        | **22**           |

### CORRECTNESS (weight: 3×)

- Does the fix address the **root cause**, not just a symptom?
- Does it survive realistic input variation (empty, null, unicode, boundary values)?
- Are error states handled gracefully (no unhandled exceptions, no silent swallows)?
- If the bug was in a framework behavior, is the fix consistent with how the framework actually works (vs. a workaround that papers over it)?

### TESTING (weight: 3×)

- Does a regression test exist for this specific bug?
- **Does the test fail without the fix?** This is the most important check — verify by reading the two commits and confirming the test commit depends on the fix commit. If both commits are present and conventional-commit formatted, trust the fixer's stash-loop verification documented in `/fix-issue`. If only one commit exists, score **0**.
- Is the test asserting on **behavior** (user-visible outcome, API response shape) and **not** on implementation details (specific internal calls, mock invocation counts)?
- Is the test in the project's conventional test location with the project's existing framework?

### MINIMALITY (weight: 2×)

- Is every changed line necessary for the fix?
- Are there any **formatting-only changes** (reformatted unrelated lines, reordered imports, whitespace)? Flag them.
- Are there any **drive-by refactors** (renaming variables, extracting helpers, changing unrelated function signatures) that are not required to fix the bug?
- Is the fix as small as it can be without being cryptic?

**Examples — GOOD refactor-while-fixing (score 2):**

- The bug is a null-pointer crash in `parseDate(input)`. The fix adds an input guard and, in the same commit, extracts a two-line `isValidDateInput()` helper because the same check was needed twice in the function. **Minimal, local, required.**

**Examples — BAD refactor-while-fixing (score 0 or 1):**

- The bug is a null crash in `parseDate`. The PR fixes it, and *also* converts the whole file from CommonJS to ESM, *also* renames `parseDate` to `parseDateSafe` across 14 callsites, *also* reformats the file with different Prettier settings. **Three unrelated refactors masquerading as a fix.** Score MINIMALITY = 0 and block.
- The bug is a typo in an error message. The PR fixes the typo and also adds a new test utility file `tests/helpers/dates.ts` that's not used by the regression test. **Scope creep.** Score MINIMALITY = 1 and comment.

Rule of thumb: if removing a changed line would make the test fail, it's necessary. If not, it probably belongs in a separate PR.

### SAFETY (weight: 2×)

- Any **new dependencies**? If yes, are they well-known, actively maintained, and free of recent advisories? (A quick `npm audit` / `cargo audit` style mental check, not a deep audit.)
- Any changes to **auth, permissions, session handling, or data access**? If yes, the PR needs extra scrutiny — does the fix accidentally widen access, skip a permission check, or bypass validation?
- Any **raw SQL string concatenation**, **`innerHTML` with user data**, **`eval`**, **`new Function(...)`**, **`dangerouslySetInnerHTML`**, **`child_process.exec` with interpolated user input**? Score 0 and block.
- Any hardcoded secrets, API keys, or tokens in the diff? Score 0 and block.

### STYLE (weight: 1×)

- Matches the file's existing style (indentation, quotes, naming conventions)?
- Variable and function names are descriptive and consistent with the codebase?
- No commented-out code left behind?
- No `console.log`, `print`, `dbg!`, or debug statements?

## Calculating the total

```
total = (correctness × 3) + (testing × 3) + (minimality × 2) + (safety × 2) + (style × 1)
```

Maximum possible: **22**.

## Decision thresholds

| Total | Any CORRECTNESS=0? | Any TESTING=0? | Decision |
|-------|--------------------|----------------|----------|
| ≥ 18  | no                 | no             | **APPROVE** |
| 12–17 | no                 | no             | **APPROVE with inline comments** (author addresses later) |
| < 12  | no                 | no             | **REQUEST CHANGES** with specific feedback |
| any   | **yes**            | any            | **REQUEST CHANGES** — block regardless of total |
| any   | any                | **yes**        | **REQUEST CHANGES** — block regardless of total |

A 0 in CORRECTNESS or TESTING is an **automatic block**. Those two dimensions are non-negotiable.

A 0 in SAFETY is also a block in practice (every SAFETY 0 listed above is a security-grade failure), but the threshold table above surfaces it via low total.

## Scorecard format (for the review body)

The review body must start with this scorecard as a markdown table:

```markdown
## BugHive Rubric Scorecard

| Dimension    | Score | Weighted | Notes |
|--------------|:-----:|:--------:|-------|
| CORRECTNESS  |   2   |    6     | Root cause: undefined confirm password. Fix guards correctly. |
| TESTING      |   2   |    6     | Regression test + stash-loop verified in commits. |
| MINIMALITY   |   2   |    4     | Only the guarded line changed. |
| SAFETY       |   2   |    4     | No new deps; no auth surface touched. |
| STYLE        |   1   |    1     | One tab/space inconsistency noted inline. |
| **Total**    |       | **21/22** | |

**Decision:** APPROVE
```

## Decision audit trail

Every review must append a decision audit block at the end of the review body. This is machine-parseable and lets us debug why a review went the way it did:

```
[DECISION_LOG]
[DECISION] APPROVE
[REASONING] Total 21/22. No blocking zeros. Style note is minor and non-blocking.
[EVIDENCE] Fix commit: abc123. Test commit: def456. Regression test: tests/signup.test.tsx:47.
[/DECISION_LOG]
```

Use `APPROVE`, `APPROVE_WITH_COMMENTS`, or `REQUEST_CHANGES` as the decision value. Reasoning and evidence are free text but should be short and grounded in the scorecard.
