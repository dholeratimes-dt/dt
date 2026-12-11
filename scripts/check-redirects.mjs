import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { canonicalCasePaths } from "../src/lib/redirectRoutes.mjs";
import { siteRedirectRules } from "../src/lib/redirectRules.mjs";

// Run against a production build, then against the deployed site:
// node scripts/check-redirects.mjs http://127.0.0.1:3100
const origin = new URL(process.argv[2] || "http://127.0.0.1:3100");
const allowedHosts = new Set([origin.hostname, "www.dholeratimes.com", "dholeratimes.com"]);
const redirects = new Set([301, 302, 303, 307, 308]);
const limit = 1500;
const pages = new Map();
const queue = new Set(["/", ...canonicalCasePaths]);
const loops = [];
const errors = [];
const redirectingLinks = new Map();
const linkedFrom = new Map();

function pathFor(href, base = origin) {
  try {
    const url = new URL(href.replaceAll("&amp;", "&"), base);
    if (!["http:", "https:"].includes(url.protocol) || !allowedHosts.has(url.hostname)) return null;
    // Tracking values and in-page anchors do not identify another HTML page.
    return url.pathname + (url.searchParams.has("page") ? `?page=${url.searchParams.get("page")}` : "");
  } catch {
    return null;
  }
}

async function request(path) {
  if (!pages.has(path)) pages.set(path, (async () => {
    const response = await fetch(new URL(path, origin), {
      redirect: "manual", signal: AbortSignal.timeout(30000),
      headers: { "user-agent": "DholeraTimes-Redirect-Audit/1.0" },
    });
    const html = response.headers.get("content-type")?.includes("text/html") && response.status === 200
      ? await response.text() : "";
    if (!html) await response.body?.cancel();
    return { path, status: response.status, location: response.headers.get("location"), html };
  })());
  return pages.get(path);
}

async function visit(start) {
  const chain = [];
  let path = start;
  try {
    for (let hops = 0; hops < 20; hops++) {
      if (chain.includes(path)) { loops.push([...chain, path]); return; }
      chain.push(path);
      const page = await request(path);
      if (redirects.has(page.status)) {
        const next = pathFor(page.location || "", new URL(path, origin));
        if (!next) return; // External destinations are outside this internal crawl.
        path = next;
        continue;
      }
      if (chain.length > 1) redirectingLinks.set(start, chain);
      if (page.html) {
        for (const match of page.html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/gi)) {
          const link = pathFor(match[1], new URL(path, origin));
          if (link && !/\.(?:pdf|jpe?g|png|webp|svg|gif|mp4|zip)$/i.test(link)) {
            queue.add(link);
            if (!linkedFrom.has(link)) linkedFrom.set(link, new Set());
            linkedFrom.get(link).add(path);
          }
        }
      }
      return;
    }
    loops.push([...chain, "exceeded 20 redirects"]);
  } catch (error) {
    errors.push({ path: start, error: error.message });
  }
}

const sitemapResponse = await fetch(new URL("/sitemap.xml", origin));
assert.equal(sitemapResponse.status, 200, "sitemap.xml must be available");
const sitemap = await sitemapResponse.text();
const sitemapPaths = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => pathFor(match[1])).filter(Boolean));
for (const path of sitemapPaths) queue.add(path);
const sitemapCount = sitemapPaths.size;
for (const { source } of siteRedirectRules) queue.add(source.replace(/\/:\w+\*$/, ""));
queue.delete(null);
const visited = new Set();
while (visited.size < queue.size && visited.size < limit) {
  const batch = [...queue].filter((path) => !visited.has(path)).slice(0, 4);
  batch.forEach((path) => visited.add(path));
  await Promise.all(batch.map(visit));
  if (visited.size % 40 === 0) console.log(`Checked ${visited.size} URLs; discovered ${queue.size}`);
}
const responses = await Promise.allSettled([...pages.values()]);
const statuses = {};
const unsuccessful = [];
for (const result of responses) {
  if (result.status !== "fulfilled") continue;
  const { path, status } = result.value;
  statuses[status] = (statuses[status] || 0) + 1;
  if (status >= 400) unsuccessful.push({ path, status });
}
const report = {
  origin: origin.origin, checkedAt: new Date().toISOString(), sitemapCount,
  checked: pages.size, startUrls: visited.size, discovered: queue.size, complete: visited.size === queue.size,
  statuses, loops, errors, unsuccessful, redirectChains: [...redirectingLinks.values()],
  redirectingInternalLinks: [...redirectingLinks].filter(([path]) => linkedFrom.has(path))
    .map(([path, chain]) => ({ path, chain, linkedFrom: [...linkedFrom.get(path)] })),
};
await mkdir("tmp/seo-audit", { recursive: true });
await writeFile("tmp/seo-audit/redirect-crawl.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ...report, redirectChains: report.redirectChains.length, unsuccessful: unsuccessful.length }, null, 2));
assert.equal(loops.length, 0, "Internal redirect loops found; see tmp/seo-audit/redirect-crawl.json");
assert.equal(errors.length, 0, "Some URLs could not be checked");
assert.ok(report.complete, `Crawl reached its ${limit}-URL limit`);
