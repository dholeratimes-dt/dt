This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Performance and SEO checks

Measure a production build, since `next dev` includes debugging code and compiles
routes on demand. Keep the development server on port 3000 and use a separate
terminal for the production audit:

```powershell
$env:DT_BUILD_DIR = ".next-perf"
npm run build
npm start -- --port 3100
```

Run Chrome Lighthouse against `http://localhost:3100/` in a fresh incognito
session, using the mobile preset and both Performance and SEO categories. Check
`http://localhost:3100/robots.txt` directly as well. The static file needs no
route compilation or CMS access and is cached for one hour.

Production builds use Next.js's shared, hashed CSS files. The full Tailwind
bundle is no longer inlined into every HTML response and its React payload.
This reduces document parsing and allows styles to stay cached between pages.
Keep the page's hero image at high priority; navbar artwork loads eagerly at
low priority without adding preloads ahead of the hero.

The common popup, news sidebar and contact form load reCAPTCHA only after a
valid submission. Verification yields until the submitting state can paint;
the server still requires a verified token before sending a lead. Opening a
popup or editing these forms no longer starts the CAPTCHA bundle while typing.
Navbar links disable speculative route prefetching on every public page, and
its background detector shares computed styles within each animation frame.

See [the mobile INP investigation](artifacts/performance/mobile-inp-review-2026-12-26.md)
and [December 22 regression follow-up](artifacts/performance/mobile-inp-dec22-followup.md)
for interaction measurements, the remaining Google tag work and Search Console
validation requirements. A local interaction test cannot certify Google's
rolling real-user Core Web Vitals result for all URLs.

Tracking remains enabled on page load. The GTM container includes Google Ads,
GA4, Meta and Clarity; their network requests and main-thread work contribute to
the measured score. Review duplicate destinations and unused tags in GTM when
maintaining the container. No tracking is disabled for Lighthouse.

Run the regression suite with `node --test tests/*.test.mjs`.

The dynamically generated `/llms.txt` is built from the canonical, indexable
URLs in `sitemap.xml` and refreshes every 60 seconds, including newly published
blogs, news, legal guides, events and Dholera SIR pages.

## Redirect audit and server configuration

Application redirects, published Sanity redirects, legal aliases, trailing
slashes and the public HTTPS/www origin are resolved together in
`src/middleware.js`. Historical application rules retain HTTP 308; editorial
rules retain 301/302. Redirect query strings are preserved. Next's automatic
slash redirect and pre-middleware redirect table are disabled so they cannot
create intermediate responses.

Audit the deployed site, including discovered page URLs, CMS redirect sources,
and HTTP/HTTPS, apex/www and slash variants:

```powershell
node --env-file=.env.local scripts/audit-redirects.mjs https://www.dholeratimes.com --output=artifacts/redirect-audit/live
```

The JSON and CSV record every full URL, each HTTP status/Location, the final
status and hop count. Two or more HTTP redirect responses count as multi-hop.
Published CMS content is checked even when it is excluded from the sitemap.
When replaying an earlier crawl, build-specific `/_next/` resources are
rediscovered from current HTML instead of replaying obsolete chunk URLs.
External sites, API/Studio, unlinked arbitrary paths and unlimited query
permutations are outside the audit. Wildcard rules are checked using their
base paths and discovered concrete URLs. The command exits unsuccessfully for
incomplete discovery or request errors; add `--assert-single-hop` to fail when
any chain takes multiple redirects. A final 404 is reported separately from
redirect-chain length.

The live Nginx configuration currently redirects HTTP and apex requests before
they reach Next.js. Deploying the application alone cannot remove that first
hop. After deploying the application, apply
`deploy/nginx/dholeratimes-proxy.inc` to all existing public HTTP and HTTPS
virtual hosts, replacing the root proxy location and removing host/HTTPS
`return`/rewrite rules. Retain the existing TLS certificates, ACME locations
and unrelated settings, validate with `sudo nginx -t`, then reload Nginx.
This lets Next.js send one response containing the final HTTPS/www/path URL.
The include is a server configuration change to apply, not an automatically
deployed file.

For a production build on a local port, verify the same live URL inventory:

```powershell
node --env-file=.env.local scripts/audit-redirects.mjs http://127.0.0.1:3100 --simulate-public-hosts --seeds=artifacts/redirect-audit/live.json --output=artifacts/redirect-audit/fixed --assert-single-hop
```

This simulation sends original Host and X-Forwarded-Proto headers to the local
application. It verifies application behavior behind the proposed proxy;
it does not verify that a production Nginx change has been deployed. Repeat
the live audit after deploying both changes.

Compare completed audits and export the exact URLs whose chains or failing
destinations were corrected:

```powershell
node scripts/compare-redirect-audits.mjs artifacts/redirect-audit/live-current.json artifacts/redirect-audit/local-current.json artifacts/redirect-audit/current-comparison
```

The `-resolved.csv` includes only URLs ending at HTTP 200 within one redirect;
`-unresolved.csv` keeps missing pages, request errors and unchecked URLs out of
the resolved list. Local simulations are explicitly labelled as pending
deployment. See [the latest audit findings](artifacts/redirect-audit/README.md)
for the live server limitation and the six newly corrected article routes.

The GTM performance draft at
`artifacts/gtm/GTM-NLL6M3PL.performance-draft.json` preserves all existing tags,
event parameters, click/form triggers, consent settings, Meta attribution code,
and Clarity recording. Its `DT - Combined Google tag verified` constant defaults
to `false`, so importing it does not suppress any existing tracking.

Before enabling that constant, a Google tag administrator must review the three
tags' account settings and combine them while retaining GA4 `G-7TB2TDXYX0` and
Ads `AW-17011995425` / `AW-18098009906` on `GT-T5PQ3QDN`. This account operation
cannot be performed by editing a GTM export. Google's procedure and configuration
tradeoffs are documented at https://support.google.com/tagmanager/answer/12329709.
Only after checking all destinations and previewing pageviews, callback clicks,
successful `lead_form` submissions, WhatsApp/call events and article events should
the constant be set to `true` in a review workspace. That suppresses the two
secondary Initialization configs, retaining the combined tag and every event tag.
Re-run mobile Lighthouse with real tracking after the preview is deployed; the
draft's disabled default does not claim a performance score increase.

Regenerate the draft from a fresh export using
`node scripts/prepare-gtm-performance.mjs <export.json>`.

Production Tailwind builds follow local imports from every App Router entry,
including dynamic form and modal imports. Unused older components no longer add
utilities to the shared stylesheet. Development keeps the normal source globs
so new components receive styles immediately without restarting the server.

## Sanity quota and outage recovery

The homepage skips the middleware's editorial redirect lookup; internal pages
previously awaited that lookup without handling a cold-start failure. A Sanity
402 (`plan_limit_reached`) could therefore stop even static internal pages.
Middleware now retains its last successful rules during an outage, or uses the
application's local redirect rules if no CMS rules have loaded. Host, HTTPS and
path normalization continue to work. CMS-only rules become available again
after a successful retry; middleware's rules are held in memory per worker.

Public CMS reads use Sanity's CDN anonymously and Next's data cache. Successful query results
are also saved in `.cache/sanity`, independently of `.next`, for use after a
rebuild or PM2 restart. Reads normally refresh after one hour, on demand, with
earlier expiration through the authenticated publishing webhook. On quota, rate-limit, server or network errors,
the last successful non-null result can be served for up to 30 days from its
original fetch. Failed requests never overwrite snapshots with empty lists or
missing articles. Requests for the same query share one in-flight fetch.

A quota failure pauses CMS requests for 15 minutes in that cache instance;
other temporary failures pause them for 30 seconds. After that, the next request
tries again. The Sanity transport has a five-second timeout and disables its
automatic retries. Studio editing uses its original client. The existing
revalidation webhook expires both Next's public data tag and snapshot freshness
without deleting the last successful snapshots.

Webhook retries use Sanity's `idempotency-key` to avoid invalidating the same
content again after it has refreshed. Completion keys are hashed and kept in
the cache metadata (the latest 1,024 deliveries, for up to 24 hours), including
across restarts when disk storage is writable. Completion is recorded only
after both snapshot and Next tag/path invalidation succeed, so failed work can
retry. Manual requests without a delivery key still force a refresh.
Draft/release-version events, contact submissions, and explicitly different
projects/datasets are ignored. Other-site post/redirect events can be ignored
when a payload includes both `before` and `after` and proves neither belongs
to this site. Unknown legacy payloads still refresh, preserving deletes and
moves between sites. An optional webhook projection for that check is:

```groq
{
  "before": before(){_id, _type, site},
  "after": after(){_id, _type, site}
}
```

Middleware runs on Node.js (Next 15.5 or newer) and shares the public redirect
snapshot with article links, the redirect API and the sitemap. Its small
in-memory resolver checks that snapshot every minute without querying Sanity
every minute. A webhook therefore updates middleware rules within about a
minute of a subsequent visit. The sitemap and `llms.txt` share one post catalog;
unknown article slugs use that same catalog instead of querying each random URL.
Public request tags use `dholera-times.public.query-<hash>` for attribution in
Sanity request logs. See [the request audit](docs/sanity-api-usage-audit.md).
Article cards and links in the content sections disable Next.js prefetching,
so scrolling past them does not load article routes and their CMS data before
a visitor clicks. Normal link navigation and server-side caching still work.

When no saved content exists, CMS pages display **Content temporarily
unavailable**, with homepage and enquiry links, instead of crashing or falsely
returning an article-not-found result. Full-page placeholders request `noindex`;
a missing homepage or Dholera SIR subsection leaves the rest of that page
available and does not add `noindex`. Next may retain a placeholder until its
normal revalidation interval. Genuine missing article responses remain 404s.
Sitemaps retain known static URLs and any available cached CMS results if a
query has no snapshot. The redirect API returns a retryable 503 when it has no
saved rules. These optional CMS lookups do not prevent a cold production build.

Optional server environment settings:

```dotenv
# Use an absolute, writable, shared path when deployment replaces release folders.
SANITY_CACHE_DIR=/var/www/dt/.cache/sanity
# Maximum age of a disk snapshot served after a temporary CMS failure (30 days).
SANITY_CACHE_MAX_STALE_SECONDS=2592000
```

Deploy with the normal production build and restart the existing PM2 application
with its updated environment. Preserve the configured cache directory between
releases and give the application user write access. The included GitHub deploy
workflow sets `/var/www/dt/.cache/sanity` for PM2 and archives successful build
snapshots alongside the application. Extraction adds those snapshots without
deleting older runtime snapshots. Without writable storage,
the cache falls back to memory and logs a warning; those snapshots cannot survive
a restart. Multiple servers need a shared cache directory for shared snapshots;
outage retry delays are local to each running cache instance.
The default directory is relative to the server's working directory. Set an
absolute `SANITY_CACHE_DIR` when running the standalone server from inside the
build output, or when the deployment changes the working directory.
For immediate refreshes after publishing, set the GitHub Actions secret
`REVALIDATION_SECRET` to the same value used by the Sanity revalidation webhook.
The deployment passes it to PM2. If it is unset or empty, the webhook rejects
requests and normal time-based revalidation remains available.
In that case new posts and edits may take approximately an hour to appear;
layered ISR refreshes can take longer by a subsequent request/revalidation cycle.
Configure the webhook for published content for this site; draft edits and
unrelated sites should not invalidate all these caches.

Existing Next data/HTML caches remain useful, but an article that has never
successfully loaded cannot be reconstructed during a quota outage. This change
keeps the site accessible; it does not reset Sanity's quota. Do not clear caches
while recovering from the outage. `clean` and `clean:cache` preserve
`.cache/sanity`; a deployment's own cleanup must preserve it as well.

## Local cleanup

Preview the removable generated files and their disk usage with
`npm run clean -- --dry-run`. Stop local Next.js servers before clearing builds
or caches.

- `npm run clean` removes `.next`, `.next-perf`, and the three generated audit
  folders: `tmp/blog-performance`, `tmp/di`, and `tmp/seo-audit`.
- `npm run clean:cache` removes only `.next/cache` and `.next-perf/cache`, keeping
  compiled pages. The next requests rebuild data and image caches.
- `npm run clean:reports` removes only those three audit folders, keeping builds
  and their caches. It can run independently of the website.

All commands accept `-- --dry-run`. Source, public assets, environment files,
redirect audit artifacts and unrelated temporary files are preserved. Symlink
and junction targets are rejected before cleanup begins. Run `npm run build`
after a full cleanup before `npm start`. Normal builds retain useful caches;
cleanup is an explicit maintenance step, not part of each request or build.

Article recommendations share two cached lists of six cards for one hour,
instead of storing nearly identical sidebar lists for every visited slug.
The existing `dholera-blogs` and `dholera-news` webhook tags refresh these lists.
The public logo and favicon can be cached for one day; Next.js manages caching
for HTML, hashed build assets and optimized images.
The Dholera SIR landing page also revalidates every hour, displaying three cards
from the shared six-card news cache and sharing body-free project cards with its
article sidebars. The existing revalidation webhook refreshes these caches.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
