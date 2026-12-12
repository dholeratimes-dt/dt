# Homepage TBT review — 12 December 2026

The code changes reduce unnecessary client work, but repeated production audits
do **not** establish an improvement in overall Total Blocking Time. The dominant
remaining work comes from the tracking tags loaded by `GTM-NLL6M3PL`.

## Production measurements

Mobile Lighthouse, cold browser sessions, all tracking enabled. Baseline and
updated builds use separate output directories and the same machine/settings.
These are local lab results, not Search Console/CrUX field measurements.

| Build | Run | TBT | LCP | CLS | Performance |
| --- | --- | ---: | ---: | ---: | ---: |
| Baseline | Initial | 896 ms | 3.87 s | 0 | 66 |
| Baseline | Confirmation | 570 ms | 3.54 s | 0 | 75 |
| Final code | Initial | 665 ms | 3.47 s | 0 | 73 |
| Final code | Confirmation | 796 ms | 3.55 s | 0 | 70 |

Timing varies enough that the TBT difference is inconclusive. An intermediate
implementation also measured 987 ms; it is not included as a final-code run.
No scripts were disabled or deliberately pushed beyond the audit window.

Raw JSON/HTML reports: `tmp/seo-audit/tbt-baseline*`,
`tmp/seo-audit/tbt-final*`, and `tmp/seo-audit/tbt-after*`.

## Changes and verification

- Render the footer on the server. Footer links do not prefetch unused routes.
- Use native FAQ disclosure controls; only one answer opens at a time. The FAQ
  works without JavaScript, including before React hydration.
- Reuse GTM's existing Meta pixel SDK for client route page views, avoiding the
  extra wrapper download. GTM retains ownership of the initial page view.
- Measure carousel geometry in ResizeObserver after layout; reuse cached sizes
  during scrolling and button clicks, including after responsive resizing.
- Both production builds completed. All 79 Node tests passed, including new
  behavioral tests for the geometry cache and pixel SDK reuse.
- Browser comparisons passed at 412, 768, and 1440 pixels: identical hero
  resources, section dimensions within one pixel, and identical footer links.
  Initial CLS remained below 0.001. Carousel, resize, and FAQ checks passed.
- Targeted lint still reports the two existing `react-hooks/set-state-in-effect`
  errors in Navbar's route reset effects. The other edited files pass.
- Both builds retain existing unrelated CMS import/event warnings.

## Remaining work outside the repository

The audits repeatedly load all three Google tag scripts:

- `GT-T5PQ3QDN`
- `G-7TB2TDXYX0`
- `AW-18098009906`

Clarity, Meta Pixel, and the Meta CAPI parameter builder also execute through
GTM. Local code cannot safely remove their initialization work while preserving
all of the existing tracking destinations and settings.

Review the Google tag destinations and configuration with tag administrator
access. Consolidation must preserve GA4 `G-7TB2TDXYX0` and both Ads destinations
`AW-17011995425` and `AW-18098009906`. Then preview page views, consent settings,
WhatsApp/call events, and lead conversions before publishing container changes.
[Google's tag management documentation](https://support.google.com/tagmanager/answer/12329709?hl=en)
explains the administrator requirement and how combined configurations behave.

The existing `artifacts/gtm/GTM-NLL6M3PL.performance-draft.json` is gated off
until destination/configuration consolidation is verified. It was not modified
or published during this review. No GTM or Google account settings were changed.
The browser connector was unavailable, preventing inspection of those settings.

Existing good field Core Web Vitals cannot be guaranteed by a local Lighthouse
run. The checked layout/loading behavior is preserved; field LCP, INP, and CLS
still require verification after deployment.
