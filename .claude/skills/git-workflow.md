# Skill: Git Workflow

**Version:** 1.0.0
**Read this before:** creating any branch, commit, or PR from a BugHive command (`/fix-issue`, `/triage-issue`, `/review-pr`).

This skill defines the exact branch, commit, and PR conventions for every change the fixer agent makes. The reviewer and verifier agents rely on these conventions to locate, parse, and replay work. Deviations break the pipeline.

## Branch naming

Every fix branches off the latest `main`:

```
fix/issue-<number>-<2-3-word-slug>
```

- `<number>` — the issue number, no `#`.
- `<slug>` — 2–3 lowercase words, hyphen-separated, derived from the issue title.

**Examples:**

```
fix/issue-42-signup-crash
fix/issue-107-mobile-nav-overlap
fix/issue-238-stale-dashboard-title
```

### Slug rules

- Lowercase only. Strip punctuation. Collapse whitespace to single hyphens.
- Drop filler words (`the`, `a`, `on`, `in`, `when`, `and`).
- Target 2–3 words max. Longer slugs are harder to type and read in CI logs.
- If the issue title is vague (`"Fix this"`), use the **component + symptom** instead (`fix/issue-42-auth-null-check`).

### Edge cases

- **Branch already exists** (local or remote): stop and emit `BUGHIVE_RESULT: fixed=false, reason=branch_exists`. Do not append suffixes like `-v2`; an existing branch means a prior fix attempt is in flight (see Idempotency in `CLAUDE.md`).
- **Detached HEAD or dirty worktree**: stash or abort before branching. Never branch from a dirty tree — stray files will leak into commits.
- **Fork-based repo**: always `git fetch origin main && git checkout -b fix/... origin/main`. Do not branch from a stale local `main`.
- **Default branch is not `main`**: read `bughive.config.json.defaultBranch` if present, else detect with `git remote show origin | grep 'HEAD branch'`.

## Commit messages (Conventional Commits)

Format:

```
<type>(<scope>): <description> [(closes #<issue>)]
```

- `<type>`: `fix`, `test`, `refactor`, `chore`, `docs`, `perf`.
- `<scope>`: optional, single word, component or module the change touches (`auth`, `signup`, `dashboard`, `mobile-nav`).
- `<description>`: imperative, present tense, lowercase, no trailing period.
- `(closes #<issue>)`: only on the **fix** commit, never on the test commit.

**Good:**

```
fix(signup): guard against undefined confirm password (closes #42)
test(signup): add regression test for undefined confirm password
```

**Bad:**

```
Fixed the signup bug.                          # no type, no scope, past tense
fix: fixes #42                                 # no description
fix(auth): prevent crash AND refactor types    # mixed concerns
```

## Commit strategy

**Exactly two commits per fix PR**, in this order:

1. **Fix commit** — the minimal production code change. `fix(scope): … (closes #N)`
2. **Test commit** — the regression test only. `test(scope): add regression test for #N`

Rules:

- **Never** combine fix + test in one commit. The reviewer and verifier need to run the test against `HEAD~1` to confirm it fails without the fix.
- **Never** include unrelated changes: formatting, import reordering, rename refactors, dead code cleanup, version bumps. A fix PR is a single-purpose PR.
- If the bug **cannot** be fixed without a small preceding refactor, make the refactor a **separate earlier commit** (`refactor(scope): extract X for reuse`) and call it out in the PR body under a `## Refactor` section. The fix commit must still be isolated.
- No merge commits on the fix branch. Use rebase, not merge, to pull in upstream changes.

### Monorepo scoping

In a monorepo, the commit scope **must** identify the package, not just the component:

```
fix(web/signup): guard against undefined confirm password (closes #42)
test(web/signup): add regression test for undefined confirm password
```

Read `bughive.config.json.monorepo.rootPackage` if present to resolve the scope prefix. If unset, infer from the file path of the first changed file (`apps/web/src/...` → scope `web`).

## Pre-push checklist

Before `git push`, in this exact order:

1. **Rebase on upstream main:**
   ```
   git fetch origin main
   git rebase origin/main
   ```
   On conflict: do **not** auto-resolve. Add the configured `conflict` label to the issue, post a comment explaining the conflict, emit `BUGHIVE_RESULT: fixed=false, reason=merge_conflict`, and stop.

2. **Run the full test suite.** If any test fails (including tests you did not touch), treat it as a regression from your fix. Do not push.

3. **Run the project lint command** if one exists (`npm run lint`, `pnpm lint`, `cargo clippy`, `ruff check`, etc.). Zero new warnings. If the project has pre-existing warnings, do not introduce new ones.

4. **Check for accidental files.** No `.env`, no IDE configs, no `node_modules`, no screenshots, no `.DS_Store`. Run `git diff --stat origin/main...HEAD` and visually confirm every path belongs.

5. **Verify exactly two commits on the branch** (or two plus an optional leading refactor commit). `git log --oneline origin/main..HEAD` — count must match.

## Push + PR

Push with upstream tracking:

```
git push -u origin fix/issue-<number>-<slug>
```

Open the PR via GitHub MCP. PR contract:

### PR title

```
fix: <short description> (#<issue-number>)
```

- Prefix `fix:` (no scope in the title — scope lives in the commit).
- Short description mirrors the commit description.
- Always include `(#<issue-number>)` at the end so the PR is searchable from the issue.

### PR body template

```markdown
## Summary
<1–2 sentences: what was wrong and why it mattered>

## Fix
<1–3 sentences: what the fix does and why this approach>

## Test Plan
- [x] Regression test added: `<path/to/test.spec.ts>`
- [x] Test fails without the fix (verified via `git stash` loop)
- [x] Full suite passes
- [x] Lint passes

Closes #<issue-number>
```

- The `Closes #N` footer **must** be present and on its own line so GitHub auto-closes the issue on merge.
- Do **not** include screenshots unless the bug is visual — the reviewer reads the diff, not pretty pictures.
- Do **not** @-mention humans. The triage and reviewer agents handle routing.

## Never do

- `git push --force` to a shared branch. Force-push only to your own `fix/issue-N-*` branch, and only when rebasing after a pull from `main`.
- `git commit --amend` on a pushed commit.
- `git merge main` into the fix branch. Always rebase.
- Squash the two commits into one before pushing. The reviewer needs both.
- Push to `main` directly. Ever.
- Use `--no-verify` to skip hooks. If a hook fails, fix the underlying issue.

## Verification before emitting BUGHIVE_RESULT

After the PR is open, confirm:

- `git log --oneline origin/main..HEAD` shows exactly the expected commits.
- The PR URL returned by GitHub MCP is non-null.
- The PR body contains `Closes #<issue-number>`.
- The branch name matches `fix/issue-<number>-<slug>`.

Only then emit:

```
BUGHIVE_RESULT: fixed=true, pr=<pr-number>
```
