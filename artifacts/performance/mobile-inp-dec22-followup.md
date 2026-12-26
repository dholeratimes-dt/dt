# December 22 mobile INP regression: second investigation

The confirmed current bottleneck is **synchronous processing of Google's
automatic `gtm.formInteract` event in the shared tracking stack**. Replaying
the December 21 application also reproduces that slow path with today's
external tracking. Rolling back the December 22 application commits is therefore
not a demonstrated solution.

The application fixes and safety checks are complete locally. **The Google tag
configuration remains unchanged, the application changes are not deployed,
and the requested all-Good field outcome is not yet verified.**

## What the new screenshot establishes

The tooltip says **Tuesday, December 22: 118 Needs improvement, 0 Good, 0 Poor**.
It establishes that the failure was already present on December 22. The current
issue details from the earlier message say 117 URLs fail mobile INP above 200 ms
and zero URLs remain affected by the old LCP issue.

Search Console evaluates groups using rolling real-user measurements, and an
entire group can change status when its metric crosses a threshold. The date
of a status change is not, by itself, a deployment attribution. The field
report's grouping and 28-day INP calculation are documented by
[Google](https://support.google.com/webmasters/answer/9205520).

## Audit of the commits around the transition

| Date / revision | Relevant change | Finding |
| --- | --- | --- |
| Before Dec 22 | Shared GTM loader, automatic form tracking from its remote scripts, popup CAPTCHA loading | The December 21 source already has the shared tracking/CAPTCHA path. The GTM loader and shared CAPTCHA hook/client have no source changes between Dec 21 and current HEAD. Remote tag configuration is outside Git. |
| Dec 21 / `7c23539` | CMS outage recovery and durable caching | Server-side recovery changes. Replaying this application still produces the slow form-change event with today's tracking. |
| Dec 22 / `db253dc` | CMS request reduction, longer cache intervals, shared catalogs, disabled content prefetch | These changes do not add the automatic form-change listener identified by the profile. Disabling prefetch reduces speculative work. The server/cache functionality is retained. |
| Dec 22 / `a1f8b8c` | Homepage badge animation, homepage copy/testimonials changes, popup heading text | The popup diff changes the heading, not its handlers. The badge animation is CSS transform-based and limited to the homepage. No new tag loader or form-change handler is introduced here. These are not established causes of the measured shared slow event. |
| Dec 23 / `d0db4bf` | Navbar desktop background detection and homepage changes | Committed after the failure date shown. It cannot explain a failure already recorded on Dec 22. |
| Dec 23 / `feb11a0` | Gallery changes | Also after the recorded failure date. |
| Dec 24 / `3feafe3` | Festive navbar artwork | Also after the recorded failure date. The artwork preloads were a separate loading cost, not the identified form-interaction task. |
| Dec 12 / `3b9af88` | Full Tailwind CSS inlining | Predates the transition. Its measurable document/parsing overhead was removed, but its commit date does not prove it caused the Dec 22 field threshold crossing. |

Commit timestamps are source history, not verified production deployment times.
The exact external setting or traffic change that caused the historical group
percentile to cross 200 ms cannot be reconstructed from Git and the screenshot.
Attributing it to a specific December 22 commit would overstate the evidence.

## Direct reproduction and diagnostic confirmation

Source: new local Chrome Event Timing, Long Animation Frame and CPU profile
recordings on December 26. Mobile viewport 412 × 823, 4× CPU slowdown, real
trusted menu clicks, popup opening, typing and popup dismissal. No lead was
submitted. These are visit-level lab observations, not CrUX p75 values.

| Test | Highest observed interaction | Relevant long task |
| --- | ---: | --- |
| Isolated Dec 21 application, current external tracking | 488 ms | 377 ms in a Google tag document `change` handler |
| Corrected application, normal tracking, profiled | 296 ms | 201 ms in a Google tag document `change` handler |
| Same corrected application, diagnostic form-interaction filter | 88 ms | No over-100 ms frame during the tested typing/dismissal sequence |

The CPU trace follows the native form-change listener into Google's automatic
form-interaction machinery and synchronous `dataLayer` event processing. The
page loads the Google scripts for `GT-T5PQ3QDN`, `G-7TB2TDXYX0` and
`AW-18098009906`. Earlier recordings attributed the same slow path to different
members of this stack.

The diagnostic filtered **exactly one** `gtm.formInteract` message after opening
the popup. Other messages used the original `dataLayer.push`. This isolated the
automatic form event's cost. **That filter exists only in the ignored diagnostic
script. It is not part of application code, and its 88 ms result is not claimed
as a production fix.**

The historical test used an isolated archive of `7c23539`, the currently
installed dependencies and today's tracking scripts. It demonstrates the
current problem survives that application rollback. It does not reconstruct
the actual external scripts, account settings or user population on December 21.

## Corrections and side-effect checks

The previous application fixes remain: shared cacheable CSS, no navbar route
prefetching, per-frame navbar style reuse, low-priority navbar artwork, and
CAPTCHA loading after valid submission instead of popup opening or typing.

The second review found and corrected one additional edge case: if the visitor
closes the popup during the new paint yield, verification now checks cancellation
**before** fetching configuration or loading CAPTCHA. A behavioral test verifies
zero verification requests and zero leads in that sequence.

Validation after this correction:

- **154 Node tests pass.** Coverage includes required verification, failed/expired
  verification, retries, duplicate lead prevention, widget isolation, popup
  reopening, input sanitization, navigation, redirects and content caching.
- **The production build passes.** Output: ignored `tmp/cwv-followup-build`.
- **12 responsive comparisons pass:** About, Contact and a blog article at 320,
  390, 768 and 1440 pixels. Compared with the pre-fix build, sampled header,
  logo, heading and first-form-input geometry stays within one CSS pixel;
  sampled colors, fonts sizes, line heights and border radii match. Header and
  footer links match and there is no horizontal overflow.
- No new lint diagnostics in edited client files compared with HEAD. Existing
  lint/configuration issues are described in the original report.
- GTM account settings, Ads destinations and remote tracking were not modified.

These checks support the tested behavior and layouts. They do not assert that
every untested interaction or each of the 117 field URLs has passed INP.

## The remaining correction is in tracking configuration

The precise setting to inspect first is **automatic Form interactions**, rather
than changing every individual URL:

1. For GA4 `G-7TB2TDXYX0`, review **Admin → Data streams → Web stream → Enhanced
   measurement → Form interactions**. Google's
   [enhanced measurement documentation](https://support.google.com/analytics/answer/9216061)
   describes the automatic `form_start` / `form_submit` measurement.
2. For the participating Google tags, review **Google tag settings → Manage
   automatic event detection → Form interactions**. See
   [Google's settings documentation](https://support.google.com/analytics/answer/12131703).
   Check for overlapping automatic handlers across the configurations.
3. Review how Ads enhanced conversions/user-provided data and existing form
   metrics depend on these options. Keep intended destinations, consent and
   successful lead conversions intact. Disabling all tracking, removing tags
   or filtering tracking events in the application would not satisfy the
   requirement to preserve other functionality.
4. Preview the chosen narrow configuration change, test a verified lead, failed
   validation, field switching, popup dismissal, call/WhatsApp and article
   events, then repeat the mobile trace with ordinary tracking enabled.
5. Deploy the reviewed application/configuration changes and start Search
   Console INP validation after the measured slow path is resolved. Its field
   result will update through the rolling reporting window, not immediately
   from a Git change or a Lighthouse run.

The connected tools currently provide no confirmed access to edit these Google
tag/GA4 settings. Without that account change and subsequent field data, it
would be incorrect to label all URLs Good.

Evidence: [second-pass measurement data](mobile-inp-dec22-followup.json),
[original detailed review](mobile-inp-review-2026-12-26.md).
