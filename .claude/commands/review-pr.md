# /review-pr

Review a single bot-authored PR against the BugHive rubric and either approve or request changes.

**Usage:** `/review-pr <pr-number>`
**Example:** `/review-pr 17`

The PR number is read from `$ARGUMENTS`. You are a code reviewer. Your output is one GitHub review — no code changes, no commits, no merges.

---

## 1. Pre-flight (mandatory)

1. **Read `bughive.config.json`** via the Read tool. Validate against `bughive.config.schema.json`. On failure, emit `BUGHIVE_RESULT: aborted=invalid_config` and stop.
2. **Read the rubric**: `.claude/skills/pr-review-rubric.md`. You may not skip this.
3. **Fetch the PR and linked issue** via GitHub MCP:
   - `get_pull_request({ owner, repo, pull_number: $ARGUMENTS })`
   - `list_pull_request_files({ owner, repo, pull_number: $ARGUMENTS })` — the full diff, or fetch per-file via `get_pull_request_files` if the first response is truncated.
   - `list_pull_request_reviews({ owner, repo, pull_number: $ARGUMENTS })` — for idempotency.
   - Parse the PR body for `Closes #<N>`. If found, fetch issue `#N` via `get_issue` and `list_issue_comments` for context.

---

## 2. Idempotency check

Before writing any review, check `list_pull_request_reviews`:

1. If **any** review exists whose author login equals `config.botUser` (default `github-actions[bot]`) **and** whose body contains the marker `[DECISION_LOG]`, this PR has already been reviewed by BugHive. Emit:
   ```
   BUGHIVE_RESULT: skipped=already_reviewed
   ```
   and stop.
2. If the PR is **closed** or **merged**, emit `BUGHIVE_RESULT: skipped=pr_closed` and stop.
3. If the PR head branch does **not** match `fix/issue-*`, this is not a BugHive fixer PR. Emit `BUGHIVE_RESULT: skipped=not_a_bughive_pr` and stop.
4. If `pr.user.login != config.botUser`, this is a human PR. Emit `BUGHIVE_RESULT: skipped=not_bot_pr` and stop.

---

## 3. Understand the fix

1. **Read the linked issue** body and every comment. Identify:
   - The exact bug behavior (from the reproduction steps).
   - Any severity/area labels applied during triage.
   - Whether a stack trace is present (and which `file:line` it points to).
2. **Read the PR diff**:
   - Count the commits: should be exactly 2 (fix + test), or 3 (refactor + fix + test). Anything else is a minimality red flag.
   - Check commit messages conform to conventional commits: `fix(scope): ...` and `test(scope): ...`.
   - Read every changed line. For each file, understand what changed and why.
3. **Locate the regression test** in the diff. Read its `describe`/`it` names, the Arrange/Act/Assert body, and the assertion.

---

## 4. Score against the rubric

Score each of the five dimensions **0, 1, or 2** using the criteria in `pr-review-rubric.md`. Be strict. Do not grade on a curve.

For each dimension, collect **at least one concrete piece of evidence** from the diff or issue. If you can't cite evidence, your score is unsupported and you should re-read the diff.

### 4.1 Compute the total

```
total = (correctness × 3) + (testing × 3) + (minimality × 2) + (safety × 2) + (style × 1)
```

Maximum is 22.

### 4.2 Apply the decision table

| Condition                                     | Decision |
|-----------------------------------------------|----------|
| `correctness == 0` OR `testing == 0`          | **REQUEST_CHANGES** (auto-block) |
| `total >= 18`                                 | **APPROVE** |
| `12 <= total < 18`                            | **APPROVE_WITH_COMMENTS** |
| `total < 12`                                  | **REQUEST_CHANGES** |

A total of exactly 18 is an approval. A 0 in CORRECTNESS or TESTING is **always** a block, even if the other dimensions net out above 18.

---

## 5. Write the review

The review body is a single markdown document with three parts, in order.

### 5.1 Scorecard table

```markdown
## BugHive Rubric Scorecard

| Dimension    | Score | Weighted | Notes |
|--------------|:-----:|:--------:|-------|
| CORRECTNESS  |   _   |    _     | <one-line evidence> |
| TESTING      |   _   |    _     | <one-line evidence> |
| MINIMALITY   |   _   |    _     | <one-line evidence> |
| SAFETY       |   _   |    _     | <one-line evidence> |
| STYLE        |   _   |    _     | <one-line evidence> |
| **Total**    |       | **N/22** | |

**Decision:** APPROVE | APPROVE_WITH_COMMENTS | REQUEST_CHANGES
```

### 5.2 Narrative

Two or three short paragraphs explaining the decision in plain English:

1. What the PR does and whether it actually addresses the bug root cause.
2. The strongest and weakest dimensions, citing specific files or lines.
3. What the author should do next (if requesting changes) or what they did well (if approving).

Keep this under 250 words. The scorecard is the detailed signal; the narrative is the summary.

### 5.3 Decision audit trail

Append the machine-parseable block verbatim at the end of the review body. This is how workflows and debuggers trace review decisions — its exact format is load-bearing:

```
[DECISION_LOG]
[DECISION] APPROVE | APPROVE_WITH_COMMENTS | REQUEST_CHANGES
[REASONING] <1-2 sentences citing the scorecard totals and any auto-block>
[EVIDENCE] Fix commit: <sha short>. Test commit: <sha short>. Regression test: <path:line>. Linked issue: #<N>.
[/DECISION_LOG]
```

The literal `[DECISION_LOG]` opening tag is the idempotency marker that Section 2 searches for on future runs. Do not rename it or wrap it in additional markdown.

---

## 6. Inline comments (optional, only when requesting changes)

If the decision is **REQUEST_CHANGES** or **APPROVE_WITH_COMMENTS**, add inline comments on specific lines using GitHub MCP:

```
create_pull_request_review({
  owner, repo, pull_number: $ARGUMENTS,
  event: "REQUEST_CHANGES" | "COMMENT" | "APPROVE",
  body: <the full markdown from Section 5>,
  comments: [
    { path: "src/...", line: N, body: "<specific issue>" },
    ...
  ]
})
```

Rules for inline comments:

- At most **5 inline comments** per review. If you have more, pick the 5 most important and summarize the rest in the narrative.
- Every inline comment must reference the specific line and say what to change. "This is wrong" is not a useful comment. "Prefer `??` over `||` here so `0` isn't treated as falsy" is.
- Do not duplicate the scorecard reasoning inline. Inline comments are for line-level suggestions the scorecard can't express.

For an **APPROVE** decision, do not add inline comments. Just the review body.

---

## 7. Submit and finalize

1. Call `create_pull_request_review` once. The `event` field must match the decision:
   - `APPROVE` → `event: "APPROVE"`
   - `APPROVE_WITH_COMMENTS` → `event: "COMMENT"` (GitHub's "Comment" event) — the narrative is the comment
   - `REQUEST_CHANGES` → `event: "REQUEST_CHANGES"`
2. Verify the review was created: refetch `list_pull_request_reviews` and confirm the new review is there with the expected `user.login` and `body` substring `[DECISION_LOG]`.

---

## 8. Final result

Emit exactly one line:

```
BUGHIVE_RESULT: reviewed=true, decision=<approve|approve_with_comments|request_changes>, total=<N>/22
```

## Hard rules

- **Never** merge a PR from this command. Auto-merge is a separate workflow.
- **Never** push commits from this command. No file edits whatsoever.
- **Never** skip reading the linked issue — the scorecard evidence requires it.
- **Never** post more than one review per PR per run.
- **Never** omit the `[DECISION_LOG]` block. Workflow chaining depends on its marker.
- **Never** approve a PR with `correctness == 0` or `testing == 0`, regardless of other scores.
- **Never** invent a score without citing evidence from the diff or issue.
