# Skill: Screenshot Diffing

**Version:** 1.0.0
**Read this before:** taking before/after screenshots in `/find-bugs` or `/verify-fix`.

## Purpose

Compare two screenshots of the same page (before and after an action, or before and after a fix) and decide whether the visual difference is a bug, an expected change, or noise.

## Procedure

1. Take the **before** screenshot via `Playwright MCP browser_take_screenshot()` (or `browser_snapshot()` for an accessibility-tree snapshot — cheaper on context). Note the URL and viewport.
2. Perform the action (click, type, navigate).
3. Take the **after** screenshot.
4. Compare the two side-by-side. Look for:
   - **Layout shifts**: elements moved unexpectedly
   - **Missing elements**: buttons, text, images that disappeared
   - **Broken CSS**: overlapping elements, wrong colors, broken borders
   - **Flash of unstyled content** (FOUC)
   - **Empty states** that should not be empty
   - **Loading spinners** that never resolve
   - **Content overflow** or truncation
   - **Text overlapping other text**
   - **Buttons or links that are visually hidden or unreachable**
   - **Broken images** (broken-image icons)
   - **Inconsistent spacing or alignment** vs the rest of the page

## Visual difference report template

When you suspect a bug, write the difference like this in the issue body:

```
**Before:** [URL, viewport, scroll position]
- [What was visible — short bulleted layout description]

**After:** [URL, viewport, scroll position]
- [What is visible now]

**Difference:**
- [Element that moved/disappeared/broke]
- [Why this is unexpected]
```

## Edge cases

- **Animations**: if an element animates in/out, take the after screenshot **after** the animation has completed (wait 500ms). Don't file a bug for a transition state.
- **Scroll position differences**: scroll back to the top before the after screenshot if the action shouldn't change scroll. Otherwise note both positions.
- **Lazy-loaded content**: if images load progressively, scroll into view and wait for `load` events before declaring something "missing".
- **Dark mode flicker**: themes can re-render on hydration. If the only difference is theme, that's not a bug — note it and move on.
- **Font fallbacks**: a font that hasn't loaded yet is FOUC, not a bug. Wait 1s and re-snap.

## Responsive testing

When testing visual bugs, snap at all three viewports:

| Mode    | Width × Height |
|---------|----------------|
| Desktop | 1280 × 720     |
| Tablet  | 768 × 1024     |
| Mobile  | 375 × 812      |

If a bug only reproduces at one viewport, say so explicitly in the report.

## Pay special attention to

- Text overlapping other text (most common mobile bug)
- Buttons or links that are visually hidden or unreachable
- Images that fail to load (broken-image icons)
- Inconsistent spacing or alignment vs the rest of the page
- Z-index issues (element B sits on top of element A when it shouldn't)
- Modals/overlays that don't have a backdrop and let the underlying page receive clicks
