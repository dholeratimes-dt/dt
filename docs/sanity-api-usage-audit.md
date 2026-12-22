# Sanity request audit — 22 December 2026

## Findings and attribution

The supplied screenshot shows **250.5k API requests** and **76.2k API CDN
requests**. These are separate counters for `api.sanity.io` and
`apicdn.sanity.io`; neither counter measures human visits. One visit can cause
several CMS queries, and crawlers, builds and other applications can also make
requests. See [Sanity's quota definitions](https://www.sanity.io/docs/platform-management/plans-and-payments).

Confirmed in this repository:

- Commit `ec0c89d` (17 December) used `useCdn: false` in middleware, with a
  one-minute, process-local redirect cache. Under continuous traffic this can
  generate approximately **43,200 origin requests per 30 days per instance**,
  before accounting for cold starts and restarts. Even cached HTML still runs
  middleware. Yesterday's `7c23539` already changed middleware to the CDN and
  introduced durable caching for public page reads.
- At the start of this audit, middleware still fetched redirects independently
  every minute. Link rendering used another one-minute redirect query, and
  sitemap generation had four separate one-minute queries. `llms.txt` also
  invoked the sitemap generator. The existing page caches did not eliminate
  these separate query paths.
- Article content and recommendation caches expired every five minutes.
  Arbitrary nonexistent slugs could each create a distinct detail query.
- The Dholera SIR landing page requested a separate three-card news query while
  article sidebars already requested the same first six news cards.
- No active public-page Sanity listener or CMS polling timer was found. The
  unused `live.js` helper is not mounted in a layout. UI animation and CAPTCHA
  timers do not explain Sanity query traffic. The redirect audit script uses
  intentional live reads when run manually; the deployment workflow is manual.

**The complete historical 250k cannot be attributed from code and a dashboard
total.** Production request logs, deployed revisions, instance counts, and other
applications using this project were not available. The calculations here
describe identified amplification paths, not a reconstruction of the bill.

## Changes

| Path | Previous behavior | Updated behavior |
| --- | --- | --- |
| Middleware redirects | Independent CDN lookup each minute | Node middleware shares durable, hourly snapshots with rendered links and the redirect API |
| Sitemap posts | Three category queries each minute | One hourly catalog shared with article existence checks |
| Sitemap redirects | Separate query each minute | Same redirect query and snapshot used throughout the app |
| Article and card data | Five-minute refresh | One-hour refresh; authenticated publishing webhook expires it sooner |
| Invalid article slugs | Detail query per previously unseen slug | Shared catalog rejects unknown slugs without detail queries |
| Dholera SIR news cards | Separate three-card query | Reuses the existing six-card sidebar cache and displays three |
| Public transport | Inherited the generic client's read token | Dedicated anonymous, published CDN client; no retries, five-second timeout |
| Request attribution | No application query prefix | `dholera-times.public.query-<stable hash>` tags |
| Article prefetch | Several news/project links used defaults; legal blog cards explicitly enabled full prefetch | Content-section links load on click with `prefetch={false}` |
| Webhook retries | Every authenticated delivery expired all content again | Completed delivery keys survive restarts and repeated notifications are skipped |
| Irrelevant webhook events | Drafts, contacts and other datasets could expire public caches | Clearly irrelevant events are ignored; unknown projections remain compatible |

For perspective, a continuously exercised one-minute query can make 43,200
requests per 30 days; one hourly query makes about 720, a **98.3% reduction for
that query**. An hourly article query refreshes up to 12 times less often than
a five-minute query. Publishing, deployments, cold concurrent workers, separate
servers and independently requested articles add requests; this is not a total
monthly quota guarantee.

Token removal is not claimed as the origin-quota cause: authenticated CDN
requests are supported, but caches are segmented by token. Anonymous reads were
verified against this project's public dataset before removing the inherited
token. See [Sanity's CDN cache policy](https://www.sanity.io/docs/content-lake/api-cdn).

The durable cache still preserves last-good content during outages, avoids
persisting failures as empty content, and shares concurrent requests. A webhook
arriving during a fetch also leaves that older response expired on disk.

## Verification

- **129 automated tests pass**, including real GROQ evaluation and request
  counters. Two hundred distinct missing slugs use one catalog query and zero
  detail queries. Twenty simultaneous requests for one valid article share one
  detail fetch. Published noindex articles and existing direct URLs with other
  authors remain accessible; sitemap exclusions remain intact.
- Hour-by-hour simulation: minute-by-minute middleware and rendered-link reads
  share one transport request within the hour; expiry and authenticated
  invalidation each cause a bounded refresh.
- Production build succeeds with Next **15.5.12**; CMS pages, sitemap,
  `llms.txt` and the redirect API are emitted with hourly revalidation. Node
  middleware and its traced dependencies are included in standalone output.
- Local production HTTP verification covers **116 requests**, **139 sitemap
  URLs**, valid blog/news pages, canonical redirects, 20 repeated article visits,
  50 distinct invalid URLs, restart reuse, and a local publishing webhook.
  The invalid URLs caused **zero additional Sanity requests**; restarting caused
  **zero additional requests**. Five irrelevant webhook events and four duplicate
  deliveries (including one after a restart) added **zero requests**. There were
  **15 outbound reads** overall: nine while warming/refilling expired content
  and six refreshing a sitemap and article after a genuine test publish. All
  used the anonymous, tagged CDN transport. The webhook
  test used an isolated snapshot copy and did not publish or modify CMS content.
  The [runtime request report](../artifacts/sanity-request-audit/runtime-check.json)
  records the checked routes and outbound query tags.
- The repository's pre-existing ESLint configuration reports a circular-config
  error during the build. A separate check using the installed flat config
  passed all 16 changed backend files with zero warnings/errors. Existing
  Tailwind ambiguity warnings also remain unrelated to this change.

## Second verification pass

The follow-up review found two additional amplification paths and fixed them:

- Several news/project article links could prefetch full article data without
  a click. Blog-list legal cards explicitly passed `prefetch={true}`. Content
  sections and article body/sidebar links now use `prefetch={false}`, while
  retaining normal navigation. Next confirms this disables both viewport and
  hover prefetching in the [App Router Link reference](https://nextjs.org/docs/15/app/api-reference/components/link#prefetch).
- The webhook previously invalidated everything on each authenticated
  delivery. It now uses Sanity's delivery-specific `idempotency-key` to skip
  completed retries, with hashed completion keys persisted alongside the
  invalidation metadata (latest 1,024 keys, maximum age 24 hours). It records
  completion only after all Next tag/path invalidations succeed. Failed work
  can retry, and distinct documents in one transaction are not collapsed.
  This follows [Sanity's idempotence guidance](https://www.sanity.io/docs/content-lake/webhook-best-practices#idempotence).

The handler also ignores identifiable drafts/releases, contact submissions,
and events explicitly belonging to another project/dataset. With a
`before`/`after` payload it can also safely ignore other-site post/redirect
events; moves into or out of Dholera Times still invalidate. Incomplete legacy
payloads still work. Project-info cards now explicitly filter this site's
published documents so unrelated-site edits do not affect those results.

Regression checks verify that ten repeated webhook deliveries do not add CMS
reads, that completion survives a restart, that concurrent duplicate deliveries
invoke one invalidation, and that partial failures can retry. An absence of
public polling loops was reconfirmed. Fresh content, real publishing events,
and the normal hourly expiry still require CMS reads; this is not a claim of
zero total requests or a guarantee about integrations outside this repository.

## Deployment and follow-up

These are repository changes; production has not been deployed by this audit.
Use the normal deploy workflow, retain `/var/www/dt/.cache/sanity`, and use the
locked Next version (Node middleware requires Next 15.5+). The workflow already
sets the durable cache path and passes `REVALIDATION_SECRET` to PM2.

The local environment has **no `REVALIDATION_SECRET` configured**; production's
secret could not be verified. Ensure the Sanity webhook and deployed server use
the same nonempty secret. It should trigger for this site's published changes,
not unrelated-site documents or draft autosaves. The handler now also expires
the shared catalog and `llms.txt`. Middleware's in-memory resolver notices
snapshot invalidation within about one minute of subsequent traffic. Without
a working webhook, new content and edits fall back to roughly hourly refreshes;
layered ISR can require a subsequent request/revalidation cycle.

After deployment, filter Sanity request logs for `dholera-times.public` and
compare API and CDN rates separately. Stable query tags allow grouping recurring
requests without putting slugs or credentials in the tags. Untagged origin
traffic may come from an older deployment or another integration and needs its
own attribution. See [request tags](https://www.sanity.io/docs/platform-management/reference-api-request-tags)
and [Sanity's spike diagnosis guide](https://www.sanity.io/docs/platform-management/diagnose-api-request-spikes).
Enabling tags now cannot label older requests retroactively.
