# Mobile INP investigation — 26 December 2026

Update: the [December 22 follow-up](mobile-inp-dec22-followup.md) replays the
December 21 source, profiles the exact automatic `gtm.formInteract` path, and
records the additional cancellation fix and 154-test/12-layout safety checks.

The current Search Console failure is **mobile INP above 200 ms, affecting 117
URLs**. The issue details supplied by the site owner say validation is **Not
Started**. The earlier LCP issue says **Passed**, with **0 affected URLs**.

The application changes below are implemented and tested. They remove verified
sources of unnecessary work, but **the final browser checks still exceed 200 ms
in Google tag form-change handlers**. This is not a claim that all 117 URLs are
fixed or that their Google status has changed. Deployment, tag configuration
review and subsequent field validation are still required.

## What the previous changes did

Reviewed the current revision `3feafe3`, the recent commits, production HTML,
the earlier [performance review](home-tbt-review.md), production builds and
trusted mobile interactions. The relevant findings are:

| Previous change | Finding | Action |
| --- | --- | --- |
| December 12, `3b9af88`: enable experimental `inlineCss` | Every inspected page contained the entire 181,802-byte stylesheet, plus its serialized React representation. This enlarged documents and repeated parsing across navigation. | Restore Next's shared, hashed CSS files. |
| Navbar prefetch restricted only on selected routes | The baseline interaction run loaded 8 speculative route resources on About and 9 on a news article. | Disable navbar prefetch on every route. Two prefetches from other page content remain on these samples. |
| Shared popup eagerly loads reCAPTCHA when opened; news sidebar loads it on mount; contact form primes it on focus/touch | A baseline About typing interaction took 264 ms, including about 246 ms of input delay. A nearby long frame spent about 358 ms executing `recaptcha__en.js`. | Load verification after a valid submission instead of during popup opening or typing. |
| Navbar background sampling | Eight sample points could repeatedly read computed styles from the same elements and ancestors during a frame. | Share style and theme lookups within a frame; refresh the cache on the next frame. |
| December 24, `3feafe3`: priority logo decorations | The decorative SVG and cap added image preloads on every page. | Preserve their dimensions and appearance, but load the logo/artwork eagerly at low priority without preloads. |
| CMS/cache and redirect changes | These execute on the server. They are not the JavaScript identified in the slow form interactions. | Retain their outage handling, redirect behavior and caching. |

These findings establish costs in the current implementation. They do not prove
which deployment alone moved the rolling Search Console group across its
threshold. The complete deployment history and CrUX history were unavailable.

## Changes in the repository

- `next.config.mjs`: remove experimental full-bundle CSS inlining.
- `Navbar.jsx`: disable speculative navigation prefetch, reuse computed styles
  within each sampling frame, and remove high-priority artwork preloads.
- `PopUpForm.jsx`, news `Sidebar.jsx`, `NewContactForm.jsx`: remove eager
  reCAPTCHA initialization. Popup triggers, form fields and submission behavior
  remain covered by the existing behavioral tests.
- `useRecaptcha.js`: allow the submitting state to paint before loading or
  rendering verification. Verification remains mandatory; a lead is still sent
  only after a successful token and server-side validation.
- Tests: verify no verification requests during opening/typing, immediate
  submitting feedback, successful verified submission and per-frame navbar
  style reuse without stale colors.

The navbar and popup are included by `src/app/(main)/layout.js`, so those shared
fixes apply throughout the public route tree: home, articles, news, legal,
Dholera SIR, gallery, contact and policy pages. This is shared-template coverage;
the exact Search Console list of 117 affected URLs was not available for an
individual URL-by-URL field audit.

## Production document sizes

Source: baseline and final production build HTML, measured on December 26.
Sizes are **uncompressed bytes**. Percentages are calculated from those byte
counts. The online build refreshed home/news lists, so full-document counts
include content/cache differences; they are not isolated CSS-only savings.
The removal of the 181,802-byte inline stylesheet and its serialized copy was
checked directly. Network transfer savings are smaller because the server
compresses HTML and the final build downloads shared CSS separately.

| Page | Before | After | Reduction |
| --- | ---: | ---: | ---: |
| Home | 733,406 | 360,609 | 50.8% |
| About | 553,563 | 180,676 | 67.4% |
| Blog listing | 1,277,108 | 904,221 | 29.2% |
| News listing | 840,268 | 474,426 | 43.5% |
| Legal listing | 537,281 | 164,394 | 69.4% |

The final documents have shared stylesheet links, no full inline stylesheet,
and no cap/SVG preloads. Hero-image priority is retained.

## Mobile interaction measurements

Source: Chrome Event Timing and Long Animation Frame observers, December 26.
Tests used a 412 × 823 mobile viewport, **4× CPU slowdown**, cold resource
caches per page and real tracking. Browser input events were trusted. Each page
was loaded and hydrated, its mobile menu opened/closed, the popup opened at 32%
scroll, `Test` entered into its name field, and the popup closed. No lead was
submitted to production or a CRM.

Each number is the **slowest observed interaction in that test visit**. It is
not CrUX p75, a population sample or a declaration of field INP status. Third
party work varied between runs, and home/news content refreshed between builds;
both improvements and regressions are shown. These are diagnostic observations,
not a controlled estimate of the effect of each code change.

| Page | Baseline, ms | Final, ms | Final non-input CLS | CAPTCHA requests before submission |
| --- | ---: | ---: | ---: | ---: |
| Home | 96 | 312 | 0 | 0 |
| About | 264 | 360 | 0 | 0 |
| Blog listing | 360 | 256 | 0 | 0 |
| Blog: `2026-game-changer-residential-plots-dholera` | 616 | 280 | 0 | 0 |
| News: `ahmedabad-dholera-expressway-9-lakh-tonnes-waste` | 632 | 256 | 0 | 0 |

The intermediate CSS/navbar build, before CAPTCHA changes, measured
256/256/280/240/240 ms for these same pages. The variation confirms that removing
application costs alone does not establish a reliable sub-200 ms result while
the Google tag work remains.

The baseline article long frames attributed about 488 ms and 475 ms to Google
tag `#document.onchange` handlers. The final recordings still attribute the
slow form-blur interactions to those handlers. CAPTCHA no longer appears as a
typing-time request or initialization task in the final visits. The remaining
issue is measurable and has not been hidden by turning off tracking.

## Loading checks

Source: mobile Lighthouse, production builds on separate local ports, December
26; normal tracking enabled. Values below are rounded from the saved reports.
These are single paired lab runs, with the usual third-party timing variation.
TBT is a diagnostic and **is not INP**.

| Page/build | LCP | TBT | CLS | Performance |
| --- | ---: | ---: | ---: | ---: |
| Home, baseline | 3.55 s | 385 ms | 0 | 80 |
| Home, final | 3.40 s | 483 ms | 0 | 78 |
| Blog listing, baseline | 3.64 s | 1,554 ms | 0 | 62 |
| Blog listing, final | 3.12 s | 430 ms | 0 | 81 |

There is no demonstrated overall TBT win on the homepage. Neither final LCP
lab result is below 2.5 seconds. This does not replace or reverse the owner's
Search Console observation that its LCP issue currently has zero affected URLs.

## Remaining work needed to restore Good status

1. **Deploy the application changes.** The local production builds and audits
   do not update the live server. Keep the existing CMS snapshot directory and
   deployment environment settings.
2. **Review Google tag automatic form detection.** Inspect the settings behind
   `GT-T5PQ3QDN`, `G-7TB2TDXYX0`, and `AW-18098009906`. The actual traces identify
   document-level change handlers as the remaining slow work. Review duplicate
   automatic form/user-provided-data detection and use narrowly specified
   selectors or explicit conversion data where supported. Confirm the exact
   enabled settings before changing them; a script URL alone does not prove
   which account feature is responsible.
3. **Preserve verified conversion tracking during that review.** Retain GA4,
   both Ads destinations (`AW-17011995425`, `AW-18098009906`), Meta/Clarity and
   the intended callback, WhatsApp/call, article and successful `lead_form`
   events. Preview a valid verified lead and failed validation separately.
   Google's documentation covers [automatic event/user-data detection and
   explicit selectors](https://support.google.com/google-ads/answer/13262500)
   and [form-interaction collection settings](https://support.google.com/google-ads/answer/14662970).
4. **Resolve duplicate Google tag initialization after account verification.**
   The existing [GTM performance draft](../gtm/GTM-NLL6M3PL.performance-draft.json)
   is still gated off. It must not be described as an active fix. Combining
   destinations is an account operation; the draft cannot verify that for us.
5. **Repeat the mobile interaction test with normal tracking**, covering typing,
   switching fields, menu interactions, popup dismissal, valid form submission,
   Key Highlights and Read More on representative pages. Resolve the remaining
   over-200 ms handlers before starting field validation.
6. **Then start Search Console's INP validation.** Observe its rolling field
   window and the affected groups after deployment. Google evaluates real-user
   data over 28 days, and the group's worst metric determines its status.
   [Search Console report documentation](https://support.google.com/webmasters/answer/9205520).

The connected GSC Wizard account refused data access because it has no active
subscription/trial. No CrUX history, affected-URL export or traffic totals were
invented. A Google Tag Manager connection was offered through Markifact; it was
not connected or used to modify any account during this investigation. The tag
settings above remain an explicit blocker to verifying the requested outcome.

## Verification and evidence

- Final production build completed successfully.
- All **153 Node tests passed**, including form verification, retries, duplicate
  submission prevention, popup behavior, navbar behavior and the new INP-related
  regression checks.
- Targeted lint comparison found no new diagnostics in changed client files.
  The existing two navbar `react-hooks/set-state-in-effect` errors remain.
  The repository's normal ESLint configuration also has a pre-existing flat
  config compatibility error; this is not reported as a clean full lint run.
- `git diff --check` passed.
- [Measurement data](mobile-inp-measurements-2026-12-26.json) contains the field
  issue supplied by the owner, production HTML counts, all three sets of
  interaction results, attribution and Lighthouse summaries.
- Full local reports/build logs are retained in ignored `tmp/cwv-audit/` and
  `tmp/cwv-*.log`; the baseline build is `.next-perf` and the final build is
  `tmp/cwv-final-build`. These temporary files are not required for deployment.
