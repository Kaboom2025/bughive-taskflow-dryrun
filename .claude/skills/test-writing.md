# Skill: Test Writing

**Version:** 1.0.0
**Read this before:** writing any regression test from `/fix-issue`.

Every bug fix requires a regression test. The test is more important than the fix itself — a fix without a test will regress within weeks. The verifier agent replays these tests against staging to prove the bug is gone and stays gone.

## The three non-negotiables

Every regression test **must**:

1. **Fail without the fix** — this is what proves the test actually catches the bug. Verified via the `git stash` loop in `/fix-issue`. If the test passes without the fix, the test is wrong. Rewrite it.
2. **Pass with the fix** — obviously. If it doesn't, the fix is wrong, not the test.
3. **Be deterministic** — runs identically every time on every machine. Flaky tests are worse than no tests.

## Framework detection

Detect the test framework by reading the project root, **in this order**, and use the first match. Unit-test frameworks come first; E2E frameworks (Playwright, Cypress) are only used when the project already treats them as the primary test layer.

1. `package.json` → `devDependencies` or `dependencies` contains:
   - `jest` → **Jest**
   - `vitest` → **Vitest**
   - `mocha` → **Mocha**
   - (Only if none of the above, and the project has no unit-test layer): `@playwright/test` → **Playwright**, `cypress` → **Cypress**. Both are E2E tools; prefer a unit test at the component/module level if the bug can be reproduced there.
2. `package.json` exists but has no test framework and the project uses Bun (`bun.lockb` present) → **`bun test`** (built-in).
3. `package.json` exists but has no test framework and Node 20+ is the runtime → **`node --test`** (built-in test runner) is acceptable for pure Node code.
4. `pytest.ini` / `pyproject.toml` with `[tool.pytest.ini_options]` → **pytest**
5. `Cargo.toml` → Rust built-in `#[test]`
6. `go.mod` → Go built-in `testing` package

Use the exact framework the project already uses. **Never** introduce a second test framework alongside an existing one — the fix PR is not the place to standardize tooling.

### No-framework fallback

**First check the project language**, top of this decision:

- If the project root has `Cargo.toml`, `go.mod`, `pytest.ini`, `pyproject.toml`, `pom.xml`, `build.gradle(.kts)` → use that language's native framework from Framework detection above. **Do not scaffold Vitest.**
- If the project root has `package.json` (i.e., JavaScript/Node project) and detection finds nothing → scaffold **Vitest**.
- If neither applies → comment on the issue asking for clarification about the expected test framework, and stop.

**Vitest scaffold steps** (JS/Node projects only):

1. Install as devDependency:
   ```json
   { "devDependencies": { "vitest": "^2.0.0" } }
   ```
2. Add scripts to `package.json`:
   ```json
   { "scripts": { "test": "vitest run", "test:watch": "vitest" } }
   ```
3. Create the Vitest config file, matching the project's language:
   - Project uses TypeScript (`tsconfig.json` present) → `vitest.config.ts`.
   - Plain JS → `vitest.config.js`.

   Environment:
   - Project imports from `react`, `vue`, `svelte`, `@testing-library/*`, or has JSX/TSX files → `environment: 'jsdom'`.
   - Pure Node.js (no DOM code) → `environment: 'node'`.
4. Call this out explicitly in the PR body under a `## New Testing Infrastructure` section so the human reviewer knows.

## File location

Match the project's existing test conventions:

- **Co-located** (`Button.tsx` + `Button.test.tsx`): put the test next to the file it tests.
- **Parallel tree** (`src/auth/login.ts` + `tests/auth/login.test.ts`): mirror the source path.
- **`__tests__` folders** (`src/auth/__tests__/login.test.ts`): put it in the nearest `__tests__` folder.

If there are existing tests, use `Grep` to find one in the same area of the codebase and place the new test alongside it.

## Test structure (Arrange / Act / Assert)

Prefer `@testing-library/user-event` over the legacy `fireEvent` API when the project uses React Testing Library — it simulates realistic keyboard focus, input events, and form submission in the correct order. Only fall back to `fireEvent` if the project's existing tests all use it and introducing `userEvent` would mix styles.

```ts
import userEvent from '@testing-library/user-event';

describe('SignupForm', () => {
  it('shows "Passwords do not match" when confirm password is left untouched', async () => {
    // Arrange: render the form, fill required fields except confirm password
    const user = userEvent.setup();
    const { getByLabelText, getByRole, getByText } = render(<SignupForm />);
    await user.type(getByLabelText('Email'), 'demo@example.com');
    await user.type(getByLabelText('Password'), 'password123');

    // Act: submit the form
    await user.click(getByRole('button', { name: /sign up/i }));

    // Assert: error visible, no crash, still on the form
    expect(getByText(/passwords do not match/i)).toBeInTheDocument();
  });
});
```

### Naming

- `describe` block: the component or module under test (`SignupForm`, `parseDuration`, `POST /api/tasks`).
- `it` block: `should <expected behavior> when <condition from bug>`. Be specific. The name should read as a sentence the reviewer can understand without reading the body.

**Good:**
```
it('should return 400 when taskId is undefined')
it('should not crash when confirm password is left untouched')
```

**Bad:**
```
it('works')
it('handles the bug')
it('test case 1')
```

## What to test

Test the **behavior**, not the implementation.

- **Good:** `expect(getByText(/passwords do not match/i)).toBeInTheDocument()` — asserts the user-visible outcome.
- **Bad:** `expect(setError).toHaveBeenCalledWith('Passwords do not match')` — asserts internal state; refactors will break it.

### Cover these three cases

1. **The exact scenario from the bug report.** Use the same steps and inputs as the issue's reproduction section.
2. **One boundary case** adjacent to the bug: empty string, `null`, `undefined`, zero, negative number, empty array, max length. Pick whichever is relevant to the root cause.
3. **One "near-miss" case** that exercises the same code path with valid input, to prove the fix didn't break the happy path.

Three small assertions beat one sprawling test. It's fine to write three separate `it` blocks.

## UI-triggered bugs

If the bug reproduces through the UI:

- **Write a unit test** at the component level using the framework's component testing tools (React Testing Library, Vue Test Utils, Svelte testing-library). This is the test that runs in CI on every commit.
- **If the project already has Playwright/Cypress E2E tests**, also add an E2E test that mirrors the issue's reproduction steps exactly. Use the same selectors the persona agent used in the bug report.
- **If the project has no E2E suite**, do not scaffold one in a fix PR. Unit test only.

## API / backend bugs

Test at the handler or route level, not through the HTTP layer, unless the bug is specifically in request parsing or middleware:

```ts
describe('POST /api/tasks', () => {
  it('returns 400 when taskId is missing from the body', async () => {
    const res = await POST(new Request('http://localhost/api/tasks', {
      method: 'POST',
      body: JSON.stringify({}),
    }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/taskId/i);
  });
});
```

## Async bugs

Async bugs need extra care or they go flaky.

- **Prefer `async/await` throughout.** Mixing `.then()` chains with `await` inside the same test obscures control flow and is easy to get wrong. The one acceptable exception is asserting on a rejection path via `.catch()` (e.g., `await promise.catch(err => expect(err).toMatchObject({ code: 'BAD_INPUT' }))`) when the runner has no `expect().rejects` helper.
- **`await` every promise**, including ones you're not asserting on (`await page.click(...)`). Un-awaited promises produce `UnhandledPromiseRejection` in CI.
- **Use the framework's auto-waiting APIs** instead of `setTimeout`:
  - Playwright: `await expect(locator).toBeVisible()`
  - Testing Library: `await waitFor(() => expect(...).toBe(...))`
  - Cypress: chained `.should(...)` (automatic retry)
- **Never** `setTimeout(resolve, 2000)` as a "wait for stuff to happen." It masks race conditions and goes flaky on slower CI machines.

## Flaky-test avoidance

These are the top sources of flakiness. Avoid all of them:

- **Shared state between tests.** Each test must set up and tear down its own state. Never rely on test A running before test B.
- **Time-dependent assertions.** Use `jest.useFakeTimers()` / `vi.useFakeTimers()` and advance time explicitly. Never assert on `Date.now()` or real clock values.
- **Random values without seeding.** If the code uses `Math.random()` or `crypto.randomUUID()`, either mock it or assert on shape (`expect(id).toMatch(/^[0-9a-f-]{36}$/)`), not exact values.
- **Network calls to real services.** Mock with MSW, `nock`, `vi.mock`, or the framework's native mock. A regression test should not depend on a third-party API.
- **Order dependence on file system.** Use temp dirs via `os.tmpdir()` and clean up in `afterEach`.
- **Global state** (`localStorage`, cookies, `process.env`, singletons). Reset in `beforeEach`.

## Things that are NOT regression tests

Do not count these as satisfying the regression test requirement:

- **Snapshot tests** that just capture current output. They fail on any cosmetic change and prove nothing about the bug.
- **Tests that only assert the function was called** (`expect(fn).toHaveBeenCalled()`). That's not a behavior assertion.
- **Tests that assert no-throw** (`expect(() => doThing()).not.toThrow()`) when the original bug was a thrown error — this catches the *current* bug but doesn't verify the *right behavior*. Assert the correct output instead.

## Final check before committing

Before running the `git stash` verification loop in `/fix-issue`, re-read your test and confirm:

- [ ] The `it` name describes the exact bug from the issue
- [ ] Arrange / Act / Assert are clearly separated
- [ ] There is no `setTimeout` or hardcoded wait
- [ ] Every async call is `await`ed
- [ ] The assertion checks user-visible behavior, not implementation internals
- [ ] The test uses the project's existing framework (not a new one, unless the project had zero tests)
- [ ] The test file lives in the conventional location for this project
