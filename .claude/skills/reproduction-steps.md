# Skill: Reproduction Steps

**Version:** 1.0.0
**Read this before:** filing any GitHub issue from `/find-bugs`.

A bug report without good repro steps is useless. The fixer agent will read this issue and try to reproduce the bug from your description alone — write it as if the reader has never seen the app.

## Required sections

Every bug report **must** contain:

### 1. Numbered repro steps

- Each step is **one** action.
- Include exact text typed (in `code`).
- Include exact button labels clicked (in **bold**).
- Include explicit waits where they matter (`wait for the page to load`, `wait for the spinner to stop`).
- Include scroll actions if relevant.
- Include viewport size and persona id at the top.

**Good:**
```
1. Set viewport to 375x812 (mobile)
2. Navigate to /signup
3. Type `Demo User` in the **Name** field
4. Type `demo@example.com` in the **Email** field
5. Type `password123` in the **Password** field
6. Leave the **Confirm password** field untouched
7. Click **Sign Up**
```

**Bad:**
```
1. Try to sign up
2. It crashes
```

### 2. Expected vs Actual

```
**Expected:** Form should show "Passwords do not match" error and stay on /signup.
**Actual:** Page goes white. Error boundary screen appears with "Something went wrong".
```

Be specific. "It broke" is not actual behavior. "White screen with no content and a console TypeError" is.

### 3. Evidence

- **Before screenshot**: the last good state (e.g. the filled form before clicking Sign Up).
- **After screenshot**: the bug visible (e.g. the error boundary).
- **Full console error with stack trace**, **not truncated**. The stack trace is the most valuable debugging hint.
- **Network request/response** if relevant: method, URL, status, response body.

### 4. Environment

```
- Viewport: 1280x720
- Persona: new-user
- Timestamp: 2026-04-09T18:42:11Z
- URL at time of bug: http://localhost:3000/signup
- App version: <commit sha if known>
```

## Replay-able Playwright snippet

After filing, append a standalone Playwright snippet at the end of the issue body that replays the exact steps:

```js
// Repro for bug — paste into a Playwright script
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
  });
  const page = await context.newPage();
  await page.goto('http://localhost:3000/signup');
  await page.fill('#name', 'Demo User');
  await page.fill('#email', 'demo@example.com');
  await page.fill('#password', 'password123');
  // Intentionally do NOT touch the confirm password field
  await page.click('button[type=submit]');
  // Expect: error boundary visible
  await browser.close();
})();
```

This snippet is what the fixer agent (and humans) will use to verify the bug locally.

## Good repro vs bad repro

**Good repro** is:
- Deterministic — runs the same way every time
- Self-contained — doesn't depend on prior state you didn't set up
- Minimal — uses the fewest steps that still trigger the bug

**Bad repro** is:
- Order-dependent on something earlier in the session
- Has waits like "do this for a while" instead of explicit triggers
- Includes unrelated actions ("first sign up, then create 5 tasks, then…")

## Login-dependent bugs

If the bug requires being logged in:
1. Add a "Setup" section above the steps.
2. The first step should be the login flow with the demo credentials (`demo@example.com` / `password123`).
3. Note any cookies/state that need to exist.

## Time-dependent bugs

If the bug only reproduces under certain conditions (date, race condition, network slowness):
1. Note the condition explicitly: `Race condition — only reproduces when the user double-clicks within ~200ms`.
2. Suggest a way to reliably trigger it: `Use Playwright's page.click({ clickCount: 2, delay: 50 })`.

## Don't file these as bugs

- Intentional placeholder content ("Lorem ipsum", "Coming soon")
- Features clearly under construction
- Performance that is slow but functional (note it, don't file it — unless the persona is `power-user`)
- Styling preferences (unless objectively broken)
- Anything you're not sure about — re-test before filing
