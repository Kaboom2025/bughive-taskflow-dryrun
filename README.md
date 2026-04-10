# TaskFlow — BugHive Test Harness

A minimal Next.js 14 task manager containing **10 intentionally planted bugs**. This app exists solely to score BugHive agents. It is not a real product.

## Quick start

```bash
npm install
npm run dev
# open http://localhost:3000
```

The store is in-memory and seeded on startup with one demo user (`demo@example.com` / `password123`) and 5 tasks.

## Manual verification of all 10 bugs (~30 seconds each)

Run through this checklist before handing the harness to a BugHive agent. Every bug must reproduce.

| # | Steps | What to look for |
|---|-------|------------------|
| 1 | Go to `/signup`. Fill name + email + password. Leave the **confirm password** field untouched. Click Sign Up. | `TypeError: Cannot read properties of undefined (reading 'trim')` and the ErrorBoundary screen. |
| 2 | Go to `/signup`. Fill all fields with email = `asdfasdf`. Submit. | Form submits successfully (HTTP 201). Should have shown a validation error. |
| 3 | Sign up as a new user. (New users have zero tasks.) Land on `/dashboard`. | `TypeError: Cannot read properties of undefined (reading 'map')` — the ErrorBoundary screen. The API returned `[]`, the client expected `{ tasks: [...] }`. |
| 4 | Log in as the demo user. Go to `/settings`. Edit the name field. Click the **Dashboard** nav link without saving. Return to `/settings`. | The edited value is gone with no warning. |
| 5 | DevTools → set viewport to 375×812. Open `/dashboard`. Open the hamburger menu. | The menu items overlap the page content with no backdrop. The content underneath is still clickable. |
| 6 | Go to `/dashboard/new`. Fill in a title. Rapidly double-click **Save**. Return to `/dashboard`. | Two identical tasks appear in the list. Network log shows two `POST /api/tasks` calls. |
| 7 | Open `/dashboard` (as the demo user) and check the browser console. | `Warning: Each child in a list should have a unique "key" prop.` |
| 8 | Open `/api/tasks/does-not-exist` directly in the browser, OR open the edit page for a task that has been deleted. | HTTP 500 with `TypeError: Cannot read properties of undefined (reading 'id')`. |
| 9 | Go to `/settings`. Set name to `<img src=x onerror="alert('xss')">`. Save. Navigate to `/dashboard`. | The `alert('xss')` fires (or the img is injected into the DOM and the onerror handler runs). |
| 10 | Sign up as a brand-new user. Look at the browser tab title on `/dashboard`. | The tab title is `undefined's Dashboard - TaskFlow`. |

If any of these do not reproduce, do **not** hand the harness to a BugHive agent — fix the harness or the manifest first.

## Scoring

```bash
# Sanity-check the harness without hitting GitHub
node score.mjs --integrity

# Full scoring against a GitHub repo where issues have been filed
GH_REPO=owner/repo node score.mjs

# Strict CI mode: non-zero exit if precision<0.8 or recall<0.5
GH_REPO=owner/repo node score.mjs --strict
```

`score.mjs` reads `scoring.json`, fetches GitHub issues via `gh`, and matches each issue against the planted bugs by file path, detection signals, and title-keyword overlap.

## Reset

```bash
# Required once after the harness is committed:
git tag harness-baseline

# Then to reset between runs:
GH_REPO=owner/repo node reset-harness.mjs
# or non-interactive:
GH_REPO=owner/repo node reset-harness.mjs --yes
```

`reset-harness.mjs` closes bug-labeled issues, closes bot PRs, and hard-resets the working tree to the `harness-baseline` tag.

## Bug index

| # | File | Category | Severity |
|---|------|----------|----------|
| 1 | `src/app/signup/page.tsx` | Validation | Critical |
| 2 | `src/app/signup/page.tsx` | Validation | High |
| 3 | `src/app/dashboard/page.tsx` + `src/app/api/tasks/route.ts` | Data handling | High |
| 4 | `src/app/settings/page.tsx` | UX | Medium |
| 5 | `src/components/NavBar.tsx` | CSS | Medium |
| 6 | `src/app/dashboard/new/page.tsx` | Race condition | High |
| 7 | `src/app/dashboard/page.tsx` | React | Low |
| 8 | `src/app/api/tasks/[id]/route.ts` | API | High |
| 9 | `src/app/dashboard/page.tsx` | Security | Critical |
| 10 | `src/app/dashboard/page.tsx` | UX | Low |

See `scoring.json` for the canonical manifest with detection signals, repro steps, and fix strategies.
