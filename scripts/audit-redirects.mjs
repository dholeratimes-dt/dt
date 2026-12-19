import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { resolve, relative, sep } from "node:path";
import { get as httpGet } from "node:http";
import { Readable } from "node:stream";
import { createClient } from "@sanity/client";
import { canonicalCasePaths } from "../src/lib/redirectRoutes.mjs";
import { siteRedirectRules } from "../src/lib/redirectRules.mjs";
import { redirectQuery } from "../src/lib/redirectQuery.mjs";

// node --env-file=.env.local scripts/audit-redirects.mjs https://www.dholeratimes.com --output=artifacts/redirect-audit/live
// node --env-file=.env.local scripts/audit-redirects.mjs http://127.0.0.1:3100 --simulate-public-hosts --seeds=artifacts/redirect-audit/live.json --output=artifacts/redirect-audit/fixed
const args = process.argv.slice(2);
const origin = new URL(args.find((arg) => !arg.startsWith("--")) || "http://127.0.0.1:3100");
const option = (key, fallback) => args.find((arg) => arg.startsWith(`--${key}=`))?.slice(key.length + 3) || fallback;
const simulate = args.includes("--simulate-public-hosts");
const output = option("output", "tmp/seo-audit/redirect-crawl");
const publicOrigin = "https://www.dholeratimes.com";
const live = ["www.dholeratimes.com", "dholeratimes.com"].includes(origin.hostname);
const base = live || simulate ? publicOrigin : origin.origin;
const hosts = new Set([origin.host, "www.dholeratimes.com", "dholeratimes.com"]);
const redirectStatuses = new Set([301, 302, 303, 307, 308]);
const responses = new Map();
const sources = new Map();
const linkedFrom = new Map();
const results = new Map();
const discoveryErrors = [];
const maxUrls = Number(option("limit", "10000"));
const concurrency = Number(option("concurrency", "8"));

function internal(href, from = base) {
  try {
    const url = new URL(href.replaceAll("&amp;", "&"), from);
    if (!["http:", "https:"].includes(url.protocol) || !hosts.has(url.host)) return null;
    url.hash = "";
    if (!live && !simulate) { url.protocol = origin.protocol; url.host = origin.host; }
    return url.href;
  } catch { return null; }
}

function add(href, source, from = base) {
  if (typeof href !== "string" || /[{}]/.test(href)) return;
  const url = internal(href, from);
  if (!url || /\/(?:api|studio)(?:\/|$)/i.test(new URL(url).pathname)) return;
  if (!sources.has(url)) sources.set(url, new Set());
  sources.get(url).add(source);
}

async function request(url) {
  if (!responses.has(url)) responses.set(url, (async () => {
    let lastError;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const logical = new URL(url);
        const transport = simulate ? new URL(logical.pathname + logical.search, origin) : logical;
        const options = {
          redirect: "manual", signal: AbortSignal.timeout(20000),
          headers: {
            "user-agent": "DholeraTimes-Redirect-Audit/2.0",
            ...(simulate ? { host: logical.host, "x-forwarded-proto": logical.protocol.slice(0, -1) } : {}),
          },
        };
        // Node's fetch may ignore an overridden Host. Use http for a local
        // proxy simulation so both public Host and original protocol arrive.
        const response = simulate ? await new Promise((done, fail) => {
          const request = httpGet(transport, options, (incoming) => done(new Response(Readable.toWeb(incoming), {
            status: incoming.statusCode,
            headers: Object.entries(incoming.headers).flatMap(([name, value]) =>
              (Array.isArray(value) ? value : [value]).map((entry) => [name, entry])),
          })));
          request.on("error", fail);
        }) : await fetch(transport, options);
        const html = response.status === 200 && response.headers.get("content-type")?.includes("text/html")
          ? await response.text() : "";
        if (!html) await response.body?.cancel();
        return { url, status: response.status, location: response.headers.get("location"), server: response.headers.get("server"), html };
      } catch (error) { lastError = error; }
    }
    throw lastError;
  })());
  return responses.get(url);
}

const parsedHtml = new Set();
async function visit(start, discover) {
  const chain = [];
  let url = start;
  let error;
  for (let i = 0; i <= 15; i++) {
    if (chain.some((step) => step.url === url)) { error = "Redirect loop"; break; }
    try {
      const page = await request(url);
      chain.push({ url, status: page.status, location: page.location, server: page.server });
      if (redirectStatuses.has(page.status)) {
        if (!page.location) { error = "Redirect without Location"; break; }
        const next = internal(page.location, url);
        if (!next) { error = "External redirect destination (not crawled)"; break; }
        url = next;
        continue;
      }
      if (discover && page.html && !parsedHtml.has(url)) {
        parsedHtml.add(url);
        for (const match of page.html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']*)["']/gi)) {
          add(match[1], "internal-link", url);
          const target = internal(match[1], url);
          if (target) {
            if (!linkedFrom.has(target)) linkedFrom.set(target, new Set());
            linkedFrom.get(target).add(url);
          }
        }
        for (const match of page.html.matchAll(/<link\b[^>]*\bhref\s*=\s*["']([^"']*)["']/gi)) add(match[1], "html-link", url);
        for (const match of page.html.matchAll(/<(?:img|script|source)\b[^>]*\bsrc\s*=\s*["']([^"']*)["']/gi)) add(match[1], "html-resource", url);
        const schemaUrls = (value) => {
          if (typeof value === "string" && /^https?:\/\//.test(value)) add(value, "structured-data", url);
          else if (Array.isArray(value)) value.forEach(schemaUrls);
          else if (value && typeof value === "object") Object.values(value).forEach(schemaUrls);
        };
        // Parse only complete JSON-LD, avoiding truncated React flight strings
        // and URL fragments mentioned in ordinary article prose.
        for (const match of page.html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
          try { schemaUrls(JSON.parse(match[1])); } catch { /* invalid schema is not a crawl seed */ }
        }
      }
      break;
    } catch (failure) { error = failure.message; break; }
  }
  if (chain.length === 16 && redirectStatuses.has(chain.at(-1).status)) error = "Exceeded 15 redirects";
  const hops = chain.filter((step) => redirectStatuses.has(step.status)).length;
  results.set(start, { url: start, hops, finalUrl: chain.at(-1)?.url, finalStatus: chain.at(-1)?.status, chain, ...(error ? { error } : {}) });
}

async function batch(items, visitItem) {
  for (let offset = 0; offset < items.length; offset += concurrency) {
    await Promise.all(items.slice(offset, offset + concurrency).map(visitItem));
    if (offset % 80 === 0) console.log(`Checked ${results.size} start URLs; discovered ${sources.size}`);
  }
}

const sitemapUrls = new Set();
async function sitemap(url) {
  if (sitemapUrls.has(url)) return;
  sitemapUrls.add(url);
  try {
    const response = await fetch(simulate ? new URL(new URL(url).pathname, origin) : url, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const xml = await response.text();
    for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const target = internal(match[1], url);
      if (!target) continue;
      if (/<sitemapindex[\s>]/.test(xml)) await sitemap(target);
      else add(target, "sitemap");
    }
  } catch (error) { discoveryErrors.push({ source: url, error: error.message }); }
}

await sitemap(new URL("/sitemap.xml", base).href);
for (const path of ["/", "/robots.txt", "/sitemap.xml", ...canonicalCasePaths]) add(path, "application");
for (const rule of siteRedirectRules) {
  add(rule.source.replace(/\/:\w+\*$/, ""), "application-redirect");
  if (!rule.destination.includes(":")) add(rule.destination, "application-destination");
}

async function staticRoutes(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      if (!entry.name.startsWith("[") && !entry.name.startsWith("_") && !["api", "studio"].includes(entry.name)) await staticRoutes(path);
    } else if (/^page\.(?:jsx?|tsx?)$/.test(entry.name)) {
      const route = relative(resolve("src/app"), directory).split(sep).filter((part) => part && !part.startsWith("(")).join("/");
      add(`/${route}`, "application-route");
    }
  }
}
await staticRoutes(resolve("src/app"));

let cmsRules = [];
let publishedRoutes = [];
try {
  const client = createClient({ projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID, dataset: process.env.NEXT_PUBLIC_SANITY_DATASET, apiVersion: "2024-01-01", useCdn: false });
  cmsRules = await client.fetch(redirectQuery, { site: process.env.SITE_NAME || "dholera-times", contentSite: "dholera-times" }, { perspective: "published" });
  for (const rule of cmsRules) { add(rule.source, "cms-redirect"); add(rule.destination, "cms-destination"); }
  const posts = await client.fetch(`*[
    _type == "post" && site == "dholera-times" && author->name == "Dholera Times"
    && defined(slug.current) && slug.current != "" && slug.current != "#"
    && !(_id in path("drafts.**")) && !(_id in path("versions.**"))
  ]{ "slug": slug.current, "categories": categories[]->title }`, {}, { perspective: "published" });
  publishedRoutes = posts.flatMap(({ slug, categories = [] }) => [
    ...(categories.includes("Legal Documents") ? [`/legal-document/${slug}`]
      : categories.includes("Blog") ? [`/dholera-updates/blogs/${slug}`] : []),
    ...(categories.includes("News") ? [`/dholera-updates/latest-updates/${slug}`] : []),
    ...(categories.includes("project-Info") ? [`/dholera-sir/${slug}`] : []),
  ]);
  for (const path of publishedRoutes) add(path, "published-content");
} catch (error) { discoveryErrors.push({ source: "published CMS redirects", error: error.message }); }

if (option("seeds", "")) {
  const previous = JSON.parse(await readFile(option("seeds", ""), "utf8"));
  for (const result of previous.urls) {
    // Build-specific resources must be discovered from the current HTML.
    if (!new URL(result.url).pathname.startsWith("/_next/")) add(result.url, "previous-audit");
  }
}

while (results.size < sources.size && results.size < maxUrls) {
  const pending = [...sources.keys()].filter((url) => !results.has(url)).slice(0, Math.min(80, maxUrls - results.size));
  await batch(pending, (url) => visit(url, true));
}
const discoveredCount = sources.size;
// Measure full URLs without rewriting live Location hosts or dropping queries.
for (const href of [...sources.keys()]) {
  const path = new URL(href);
  if (path.pathname.startsWith("/_next/") || /\.[^/]+$/.test(path.pathname)) continue;
  const variants = new Set([path.pathname, path.pathname.replace(/\/+$/, "") || "/"]);
  if (path.pathname !== "/") variants.add(`${path.pathname.replace(/\/+$/, "")}/`);
  for (const pathname of variants) {
    const origins = live || simulate ? [publicOrigin, "https://dholeratimes.com", "http://www.dholeratimes.com", "http://dholeratimes.com"] : [origin.origin];
    for (const variantOrigin of origins) add(`${variantOrigin}${pathname}${path.search}`, "normalization-variant");
  }
}
await batch([...sources.keys()].filter((url) => !results.has(url)).slice(0, Math.max(0, maxUrls - results.size)), (url) => visit(url, false));

const urls = [...results.values()].sort((a, b) => a.url.localeCompare(b.url)).map((result) => ({
  ...result, sources: [...sources.get(result.url)], linkedFrom: [...(linkedFrom.get(result.url) || [])],
}));
const report = {
  origin: origin.origin, simulatedPublicHosts: simulate, checkedAt: new Date().toISOString(),
  scope: "Discoverable internal URLs from sitemap(s), rendered links/URLs, static page routes, published content (including noindex), application and published CMS redirect sources/destinations; plus HTTP/HTTPS, www/apex and slash variants of page URLs. External sites, API, Studio, arbitrary unlinked URLs and query permutations are excluded. Wildcards are sampled by their base and discovered concrete URLs.",
  complete: results.size === sources.size && discoveryErrors.length === 0,
  discoveryErrors, cmsRuleCount: cmsRules.length, cmsRules, publishedRoutes, discoveredCount, checked: urls.length,
  counts: {
    multiHop: urls.filter((url) => url.hops > 1).length,
    multiHopDiscovered: urls.filter((url) => url.hops > 1 && url.sources.some((source) => source !== "normalization-variant" && source !== "previous-audit")).length,
    oneHop: urls.filter((url) => url.hops === 1).length,
    noRedirect: urls.filter((url) => url.hops === 0 && !url.error).length,
    failedDestinations: urls.filter((url) => url.finalStatus >= 400).length,
    failedRedirectDestinations: urls.filter((url) => url.hops > 0 && url.finalStatus >= 400).length,
    errors: urls.filter((url) => url.error).length,
    loops: urls.filter((url) => /loop|Exceeded/.test(url.error || "")).length,
  },
  urls,
};
await mkdir(resolve(output, ".."), { recursive: true });
await writeFile(`${output}.json`, JSON.stringify(report, null, 2));
const csv = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
await writeFile(`${output}.csv`, [
  ["URL", "Server redirect hops", "Final URL", "Final status", "Error", "HTTP chain", "Discovery"],
  ...urls.map((result) => [result.url, result.hops, result.finalUrl, result.finalStatus, result.error,
    result.chain.map((step) => `${step.url} [${step.status}]`).join(" -> "), result.sources.join("; ")]),
].map((row) => row.map(csv).join(",")).join("\n") + "\n");
console.log(JSON.stringify({ ...report, urls: undefined, cmsRules: undefined, publishedRoutes: undefined }, null, 2));
if (!report.complete || report.counts.errors || (args.includes("--assert-single-hop") && report.counts.multiHop)) process.exitCode = 1;
