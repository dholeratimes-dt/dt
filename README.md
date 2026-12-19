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

Production builds inline CSS to remove the initial stylesheet request waterfall.
This uses Next.js 15's experimental `inlineCss` option: styles are included with
each HTML response rather than cached separately. Recheck first visits and
repeat visits when changing this setting or upgrading Next.js.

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

Article recommendations share two cached lists of six cards for five minutes,
instead of storing nearly identical sidebar lists for every visited slug.
The existing `dholera-blogs` and `dholera-news` webhook tags refresh these lists.
The public logo and favicon can be cached for one day; Next.js manages caching
for HTML, hashed build assets and optimized images.
The Dholera SIR landing page also revalidates every five minutes, fetching only
the three news cards it displays and sharing body-free project cards with its
article sidebars. The existing revalidation webhook refreshes these caches.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
