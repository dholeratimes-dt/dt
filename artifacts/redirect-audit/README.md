# Redirect audit — 19 December 2026

The code changes are verified against a local production build. **They have not
been deployed to the live server.** The SSH host could not be confirmed.

| Check | Live site before changes | Local production build, public hosts simulated |
| --- | ---: | ---: |
| URL variants checked | 2,346 | 2,353 |
| URLs taking two or more redirects | 1,191 | 0 |
| Redirect loops | 0 | 0 |
| Request/discovery errors | 0 | 0 |
| URL variants ending at 404 | 97 | 49 |

Discovery covers sitemap URLs, published content, rendered links and resources,
JSON-LD URLs, application routes and redirect rules, and 45 published CMS rules.
Page URLs also receive HTTP/HTTPS, www/apex and trailing-slash checks. External
sites, API/Studio, arbitrary unlinked paths and unlimited query combinations
are excluded. Wildcards are sampled using base paths and discovered URLs.

## Why the live site still has extra hops

Every live multi-hop result starts on HTTP or the apex host. There are 397
affected variants each on `http://dholeratimes.com`,
`http://www.dholeratimes.com` and `https://dholeratimes.com`. None start on
`https://www.dholeratimes.com`.

Nginx first redirects the origin while retaining the old path. Next.js then
redirects that path to its final URL. For example:

```text
http://dholeratimes.com/Blogs/
  301 -> https://www.dholeratimes.com/Blogs/
  308 -> https://www.dholeratimes.com/dholera-updates/blogs
  200
```

When the original host and protocol reach the corrected application directly,
the same source receives one permanent redirect to the final HTTPS/www URL.
The complete comparison identifies **1,167 former multi-hop variants that now
end at HTTP 200**. The other 24 former multi-hop variants also take at most one
redirect, but still end at missing content and are excluded from the resolved
list.

To apply this behavior in production, deploy the application and have the
server administrator apply
[`deploy/nginx/dholeratimes-proxy.inc`](../../deploy/nginx/dholeratimes-proxy.inc)
inside each existing HTTP/HTTPS, www/apex virtual host, replacing the root
proxy location and removing the earlier host/protocol return or rewrite.
Keep the existing TLS certificates, ACME locations and unrelated server settings.
Validate with `sudo nginx -t` before reloading Nginx, then repeat the live audit
with `--assert-single-hop`. The existing deployment workflow does not apply
the Nginx include automatically.

## Six additional article redirects

All paths below are relative to `https://www.dholeratimes.com`. Each target was
confirmed as published content and returned HTTP 200. The old paths previously
returned 404; the corrected build sends one HTTP 308 directly to the target,
including when host/protocol/slash cleanup is also needed.

| Old URL | Final URL |
| --- | --- |
| `/dholera-updates/blogs/adani-microsoft-ai-infrastructure-project-dholera` | `/dholera-updates/latest-updates/adani-microsoft-ai-infrastructure-project-dholera` |
| `/dholera-updates/blogs/htl-japan-facility-tata-fab-dholera` | `/dholera-updates/latest-updates/htl-japan-facility-tata-fab-dholera` |
| `/dholera-updates/blogs/nox-air-products-semiconductor-gas-hub-dholera-launch` | `/dholera-updates/latest-updates/nox-air-products-semiconductor-gas-hub-dholera-launch` |
| `/dholera-updates/latest-updates/cheap-dholera-plots-vs-developed-plots` | `/dholera-updates/blogs/cheap-dholera-plots-vs-developed-plots` |
| `/dholera-updates/latest-updates/dholera-investment-worth-investor-event` | `/dholera-updates/blogs/dholera-investment-worth-investor-event` |
| `/dholera-updates/latest-updates/dholera-investor-event-is-coming-to-gurgaon` | `/dholera-updates/blogs/dholera-investor-event-is-coming-to-gurgaon` |

This repairs 48 URL variants ending at 404. Related-article JSON-LD now uses
the same resolved article URLs as visible cards, preventing new wrong-section
links. News metadata now identifies the individual article's canonical URL and
honors its editorial noindex setting.

## Exact URL lists and evidence

- [Resolved chains and repaired destinations](current-comparison-resolved.csv):
  1,197 exact source URLs, before/after hop counts, final status and URL; every
  row ends at HTTP 200 within one redirect in the local production simulation.
- [Unresolved destinations](current-comparison-unresolved.csv): 49 variants
  still ending at 404. These are not counted as resolved.
- [Comparison JSON](current-comparison.json).
- [Live HTTP chains](live-current.json) and [CSV](live-current.csv).
- [Local production HTTP chains](local-current.json) and [CSV](local-current.csv).

The 49 unresolved variants reduce to these five final URLs:

| Missing final URL | Affected variants |
| --- | ---: |
| `/contact/career` (including `/career`) | 16 |
| `/dholera-sir-blogs/dholera-smart-city-news-2026` (including `/dholera-sir-updates/dholera-smart-city-news-2026`) | 16 |
| `/dholera-updates/blogs/dholera-plot-price` | 8 |
| `/dholera-updates/blogs/important-tips-for-buying-plots-in-dholera-smart-city` | 8 |
| `/logo.png` | 1 |

The four missing page destinations have no exact published counterpart in the
CMS inventory. They need a confirmed replacement or restored content before
they can be treated as successfully resolved. `/logo.png` is an existing broken
structured-data asset reference, separate from redirect-chain behavior.

Validation: all 89 regression tests pass. The production build completes with
an existing ESLint configuration error (`Converting circular structure to
JSON`); it is not a clean lint result. Build-time dynamic-render notices for
`/dholera-sir` are also present. Both HTTP crawls completed without request or
discovery errors.
