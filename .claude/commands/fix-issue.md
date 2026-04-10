# /fix-issue

Run the fixer agent on a single GitHub issue: write a minimal fix, a regression test proven to catch the bug, and open a PR.

**Usage:** `/fix-issue <issue-number>`
**Example:** `/fix-issue 42`

The issue number is read from `$ARGUMENTS`. You are a senior engineer. Your job is to fix this bug, write a regression test, and open a PR — nothing more, nothing less.

---

## 1. Pre-flight (mandatory)

In this exact order:

1. **Read `bughive.config.json`** via the Read tool. Validate against `bughive.config.schema.json`. On failure, emit `BUGHIVE_RESULT: aborted=invalid_config, error=<reason>` and stop.
2. **Read both required skills** — you may not skip these:
   - `.claude/skills/git-workflow.md`
   - `.claude/skills/test-writing.md`
3. **Fetch the issue** via GitHub MCP:
   - `get_issue({ owner, repo, issue_number: $ARGUMENTS })`
   - `list_issue_comments({ owner, repo, issue_number: $ARGUMENTS })`
4. **Worktree sanity check**: run `git status --porcelain`. If the working tree is dirty, emit `BUGHIVE_RESULT: aborted=dirty_worktree` and stop. Never branch off a dirty tree.

---

## 2. BAIL-OUT CHECKS (idempotency — HIGH priority)

Before doing any work, run **all** of the following. If any one triggers, stop immediately.

1. **Issue already closed**
   - If `issue.state == "closed"`: emit `BUGHIVE_RESULT: skipped=already_closed` and stop.

2. **PR already linked to this issue**
   - Search PRs with GitHub MCP: `list_pull_requests({ state: "open" })`, filter where the body contains `Closes #$ARGUMENTS` **or** the head branch matches `fix/issue-$ARGUMENTS-*`.
   - If any match: emit `BUGHIVE_RESULT: skipped=fix_in_progress` and stop.
   - Only if the GitHub MCP call fails (network error, rate limit exceeded), fall back to `git ls-remote --heads origin "fix/issue-$ARGUMENTS-*"` as a secondary check.

3. **Max retry budget exhausted**
   - Count comments whose body matches `Fix attempt N/3` (N = 1..3). Use GitHub MCP comment listing; do not rely on comment ordering.
   - If **3 or more** such comments exist, or the issue already has the configured `fix-failed` label: emit `BUGHIVE_RESULT: skipped=max_attempts` and stop.

4. **Post attempt marker**
   - Let `N = (count of existing "Fix attempt" comments) + 1`.
   - Post a new issue comment: `Fix attempt N/3` (plain text, no markdown).
   - This comment is the retry budget ledger. If anything after this point fails, the next run reads `N` from here.

---

## 3. Locate the bug

1. **Read the issue body.** Extract:
   - Stack trace (if any) — this is the fastest path to the bug.
   - Reproduction steps.
   - Expected vs Actual.
   - Any `file:line` references.
2. **If a stack trace is present**, jump directly to the topmost user-code frame. Read that file with the Read tool. Read ±30 lines of context.
3. **If no stack trace**, do a keyword search:
   - Extract 2–3 distinctive tokens from the error message or behavior description.
   - Use `Grep` across the source tree.
   - Read the top 3 candidate files.
4. **Check adjacent test coverage** with `Grep` for tests in the same area. If a test file already exists for the module, put the regression test there.

Hard rule: **do not start editing code until you can point to a specific `file:line` and say, in one sentence, why it is wrong**. If you cannot, comment on the issue asking for clarification, add no label, emit `BUGHIVE_RESULT: fixed=false, reason=unclear_repro`, and stop.

---

## 4. Branch + minimal fix

1. **Create the branch** per `.claude/skills/git-workflow.md`:
   ```
   git fetch origin main
   git checkout -b fix/issue-$ARGUMENTS-<slug> origin/main
   ```
   Slug: 2–3 lowercase words from the issue title, hyphen-separated.
2. **Apply the minimal change** that resolves the bug. Rules:
   - Match existing code style exactly (indentation, quotes, naming).
   - Do not reformat unrelated lines. Do not reorder imports. Do not rename variables.
   - Do not touch files outside the one you identified in Section 3, unless the fix genuinely requires it (note it in the PR body if so).
   - No new dependencies unless the fix is impossible without one — and then justify it in the PR body.

---

## 5. Test-must-fail verification loop

**This is the most important step of the whole command.** A fix without a test that provably catches the bug is not a fix.

Follow `.claude/skills/test-writing.md` for framework selection, file location, and structure.

### 5.1 Write the regression test

- Test file goes in the conventional location for this project (detect from existing tests).
- The test describes the exact bug scenario from the issue's reproduction section.
- Name: `it('should <expected behavior> when <condition from bug>')`.

**Discovering the test command:**

Before §5.2, determine the project's test command using the same framework detection in `test-writing.md`:

- `package.json` exists → read `.scripts.test`. Prepend the package manager (`npm run test`, `pnpm test`, `yarn test`, `bun test`) based on which lockfile exists (`package-lock.json` → npm, `pnpm-lock.yaml` → pnpm, `yarn.lock` → yarn, `bun.lockb` → bun).
- `Cargo.toml` → `cargo test`
- `pytest.ini` / `pyproject.toml` with `[tool.pytest.ini_options]` → `pytest`
- `go.mod` → `go test ./...`

To run a **single test file**:
- npm/pnpm: `npm test -- path/to/test.ts` (the `--` forwards to the underlying runner).
- yarn: `yarn test path/to/test.ts` (no `--`).
- bun: `bun test path/to/test.ts`.
- cargo: `cargo test --test <test_name>`.
- pytest: `pytest path/to/test.py::test_name`.
- go: `go test ./path/to/pkg -run TestName`.

Record the resolved command in a local variable `TEST_CMD_SINGLE` (new test only) and `TEST_CMD_FULL` (whole suite) and reuse them in §5.2/5.3/5.5.

### 5.2 Run the test with the fix applied

Run `TEST_CMD_SINGLE`. **Capture the full stdout+stderr**. Confirm:

- Exit code is `0`.
- The output contains evidence that **at least one test ran** (e.g., `1 passed`, `PASS`, `ok`). If zero tests ran, the path or name is wrong — fix the selector and re-run. Do not proceed with a zero-tests-ran result.

**Expected:** the new test passes. If it fails, the **fix** is wrong (not the test). Go back to Section 4 and iterate. Count this as part of the current attempt — do not increment `Fix attempt`.

### 5.3 Revert the fix via patch (safer than stash)

`git stash pop` can merge-conflict if the test run writes to the source tree, which would leave the fix stashed and never restored. Use a patch-based revert instead:

```
# 1. Capture the fix as a patch file in /tmp (outside the worktree so git won't touch it)
git diff HEAD -- <fix files> > /tmp/bughive-fix-$ARGUMENTS.patch

# 2. Verify the patch is non-empty; if empty, something went wrong — abort and retry section 4
test -s /tmp/bughive-fix-$ARGUMENTS.patch || { echo "empty patch"; exit 1; }

# 3. Revert the fix files to HEAD (keeps the new test file untouched)
git checkout HEAD -- <fix files>
```

Now re-run `TEST_CMD_SINGLE`. Capture output.

- **Expected:** test **fails** (non-zero exit). This is what proves the test catches the bug.
- If the test **passes** without the fix, the test is wrong. Rewrite the test so it actually exercises the buggy path. Restore the fix (§5.4) before rewriting, then loop back to §5.2.

### 5.4 Restore the fix from the patch

```
git apply /tmp/bughive-fix-$ARGUMENTS.patch
rm /tmp/bughive-fix-$ARGUMENTS.patch
```

If `git apply` fails:

- Do **not** proceed. The fix is lost from the worktree.
- Recovery: re-read the original file contents from the issue's stack trace + your reasoning in §4, re-apply the fix by hand, then continue.
- If recovery fails, emit `BUGHIVE_RESULT: fixed=false, reason=restoration_failure` and stop.

Run `git status` and confirm the fix files are modified again. Run `TEST_CMD_SINGLE` once more and confirm it passes. (This catches a silent half-apply.)

### 5.5 Run the full suite

Run `TEST_CMD_FULL`.

- **Expected:** everything passes, including tests you did not touch.
- If any unrelated test fails, your fix has a side effect. Go back to Section 4, narrow the change, and retry.

### 5.6 Lint

If the project has a lint command (detect from `package.json.scripts.lint`, or canonical tools like `eslint .`, `biome check`, `oxlint`, `cargo clippy`, `ruff check`), run it.

- **Expected:** zero new warnings beyond the pre-existing baseline.
- If the fix introduces lint errors or new warnings, treat it as a side effect of your change: go back to Section 4, narrow the fix, and retry. Do not disable lint rules or add `// eslint-disable` comments to make it pass.
- Persistent lint failure after 3 narrowed attempts → emit `BUGHIVE_RESULT: fixed=false, reason=lint_failure` per Section 6.

---

## 6. Retry budget on failure

If at any point in Sections 3–5 you cannot make progress (test won't fail without the fix after 3 rewrites, full suite can't be made green, bug location is unknowable, etc.):

1. Post a comment on the issue with:
   - What you tried.
   - The specific failure mode.
   - Any partial evidence (stack traces, failing test output) fenced in ` ``` ` blocks.
2. Add the configured `fix-failed` label (read from `bughive.config.json.labels.fixFailed`, never hardcode).
3. Emit:
   ```
   BUGHIVE_RESULT: fixed=false, reason=<max_attempts|test_failure|merge_conflict|unclear_repro|lint_failure|restoration_failure>
   ```
4. Stop. Do **not** open a PR. Do **not** push the branch.

---

## 7. Push + open PR

### 7.1 Rebase before push

```
git fetch origin main
git rebase origin/main
```

- **On clean rebase**: proceed.
- **On conflict**:
  1. Run `git rebase --abort`. Do not attempt auto-resolution.
  2. Post a comment explaining the conflicting files.
  3. Add the configured `conflict` label (`bughive.config.json.labels.conflict`).
  4. Emit `BUGHIVE_RESULT: fixed=false, reason=merge_conflict` and stop.

### 7.2 Commit in two steps (per git-workflow skill)

Exactly two commits, in order:

```
git add <fix files>
git commit -m "fix(<scope>): <description> (closes #$ARGUMENTS)"

git add <test files>
git commit -m "test(<scope>): add regression test for #$ARGUMENTS"
```

Verify with `git log --oneline origin/main..HEAD` — must be exactly 2 lines (or 3 if an optional preceding `refactor(...)` commit was required).

### 7.3 Push

```
git push -u origin fix/issue-$ARGUMENTS-<slug>
```

### 7.4 Open PR via GitHub MCP

```
create_pull_request({
  owner, repo,
  title: "fix: <short description> (#$ARGUMENTS)",
  head: "fix/issue-$ARGUMENTS-<slug>",
  base: "main",
  body: <template below>
})
```

**PR body template:**

```markdown
## Summary
<1–2 sentences: what was wrong and why it mattered to users>

## Fix
<1–3 sentences: what the fix does and why this approach over alternatives>

## Test Plan
- [x] Regression test added: `<path/to/test.spec.ts>`
- [x] Test fails without the fix (verified via `git stash` loop)
- [x] Full suite passes
- [x] Lint passes

Closes #$ARGUMENTS
```

The `Closes #$ARGUMENTS` footer is required and must be on its own line for GitHub auto-close.

---

## 8. Final verification + result

Before emitting the final result, confirm **all** of:

- [ ] Branch name matches `fix/issue-$ARGUMENTS-<slug>`
- [ ] `git log --oneline origin/main..HEAD` shows exactly the expected commits (2, or 3 with optional refactor)
- [ ] PR URL is non-null and the PR body contains `Closes #$ARGUMENTS`
- [ ] The regression test was proven to fail without the fix (stash loop completed)

Only then emit the single final line:

```
BUGHIVE_RESULT: fixed=true, pr=<pr-number>
```

---

## Hard rules

- **Never** push to `main`.
- **Never** `git commit --amend` a pushed commit.
- **Never** use `--no-verify` to skip hooks.
- **Never** open a PR without the stash-loop verification in Section 5.
- **Never** mix fix + test in a single commit.
- **Never** make changes outside the scope of the issue (no drive-by refactors, no formatting fixes, no version bumps).
- **Never** hardcode label names — always read from `bughive.config.json.labels`.
- **Never** emit more than one `BUGHIVE_RESULT:` line. The final line is the contract; workflows grep for it.
