# Skill: Error Log Reading

**Version:** 1.0.0
**Read this before:** any interaction with the app in `/find-bugs` or `/verify-fix`.

## When to check logs

**After every interaction.** Not just when something looks broken — silent failures matter too.

## What to check in the browser console

Use `Playwright MCP browser_get_console_logs()` (or equivalent) and scan for:

- **JavaScript errors**: `TypeError`, `ReferenceError`, `SyntaxError`, `RangeError`
- **Unhandled promise rejections** (`Uncaught (in promise)`)
- **React error boundaries triggered** (look for the bouncered "Something went wrong" UI plus a `componentDidCatch` log)
- **CORS errors** (`Access-Control-Allow-Origin`)
- **CSP violations** (`Content Security Policy`)
- **Hydration mismatches** (`Warning: Text content did not match`)
- **React key warnings** (`Each child in a list should have a unique "key" prop`) — low severity but valid
- **Deprecation warnings** — note them but don't usually file as bugs

## What to check in network requests

Use `Playwright MCP browser_get_network_logs()` (or equivalent) and scan for:

- **Failed API calls** (status >= 400)
- **5xx errors** — almost always a bug
- **4xx errors on user actions** — usually a validation gap or auth bug
- **Requests that timed out** (no response after 10 s)
- **Requests with unexpectedly large payloads** (> 5 MB)
- **Missing CSRF tokens** on state-changing requests
- **Redirect loops** (3+ consecutive redirects)

## React error boundary detection

Most apps wrap their root in an ErrorBoundary. When it triggers, you will see:
1. A visible "Something went wrong" / fallback UI on the page
2. A `console.error` from the boundary's `componentDidCatch`
3. A stack trace pointing to the offending component

Treat any error-boundary trigger as **at least High severity**.

## Client vs server errors

| Error type | Likely source | Severity hint |
|------------|---------------|---------------|
| `TypeError: Cannot read properties of undefined` in browser console | Client-side null reference | Critical if it crashes the page; High if it's caught |
| HTTP 500 with stack trace in response body | Server-side unhandled exception | High |
| HTTP 4xx with structured error body | Server validation working as intended OR client sending bad data | Medium |
| `Failed to fetch` / `NetworkError` | Browser couldn't reach server (CORS, network, server down) | Investigate before filing |

## Severity mapping

| Signal | Severity |
|--------|----------|
| Console error + visible UI break | Critical |
| Console error + no visible issue | Medium (silent failure) |
| Network 5xx | High |
| Network 4xx on user action that should succeed | High |
| React `key` warning | Low |
| Other deprecation warning | Low (note, often don't file) |

## Timeout interpretation

- A request that takes > 10 s and never completes is broken — file as High.
- A request that takes 2–10 s is slow but not broken — note in the report; file only if the persona is `power-user`.
- A request that takes < 2 s is normal.

## What to include in the bug report

**Always include the full error message and stack trace.** Do not truncate. The stack trace is the single most valuable piece of debugging information for the fixer agent.

If the error came from the browser console, include the console line number and the source file pointed to by the stack trace.

If the error came from a network request, include:
- Method + URL
- Status code
- Request body (if it's a POST/PUT and not too large)
- Response body
