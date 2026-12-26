# Homepage Lighthouse SEO — December 26, 2026

The production homepage now scores **100/100** in the mobile and desktop
Lighthouse SEO checks (Lighthouse 13.5.0). The baseline mobile
score was **92/100**, with exactly four non-descriptive links.

## Cause and correction

The Explore Dholera card buttons were changed to generic “Read More” labels in
commit a1f8b8c on December 22. Added visually hidden destination context to the
existing links, such as “Read More about Dholera SIR.” This gives crawlers and
screen readers a descriptive link while preserving the visible button labels,
layout, styles, destinations and prefetch behavior. The change is one JSX line
in src/app/(main)/components/home2/ExploreDholera.jsx.

| Audit | Before | After |
| --- | ---: | ---: |
| Mobile SEO | 92/100 | 100/100 |
| Desktop SEO | Not measured | 100/100 |
| Non-descriptive links | 4 | 0 |

The four destinations are Dholera SIR, Companies & Industries, Dholera Real
Estate Market, and NRI Investment. All scored SEO checks pass in both final
runs. The structured-data manual review is not part of the numerical score.

## Verification

- Production build passed using the current working tree.
- All 154 existing Node tests passed.
- git diff --check passed.
- Measurements used local production ports 3125 (before) and 3126 (after).
- Changes have not been deployed to the public website.

[Machine-readable results](homepage-lighthouse-2026-12-26.json) include audit
timestamps, version, scores, failed-link details and every SEO check result.
Full HTML/JSON Lighthouse reports remain in ignored tmp/home-seo-audit/.
