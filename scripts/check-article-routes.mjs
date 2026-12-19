import assert from "node:assert/strict";
import http from "node:http";
import { articleRouteRedirects, getArticleRouteDestination } from "../src/lib/articleRoutes.mjs";

// Run against a production build, then repeat against the deployed site.
// node scripts/check-article-routes.mjs http://127.0.0.1:3100
const origin = process.argv[2] || "http://127.0.0.1:3100";
const canonicalOrigin = "https://www.dholeratimes.com";
const request = (path, headers) => fetch(new URL(path, origin), {
  redirect: "manual", headers, signal: AbortSignal.timeout(60000),
});

async function checkPage(path) {
  const response = await request(path);
  assert.equal(response.status, 200, path);
  const html = await response.text();
  assert.ok(!/Blog post not found|Error loading blog post|<title>404:/.test(html), path);
  assert.ok(html.includes(`rel="canonical" href="${canonicalOrigin}${path}"`), `Canonical: ${path}`);
  return html;
}

for (let i = 0; i < articleRouteRedirects.length; i += 4) {
  await Promise.all(articleRouteRedirects.slice(i, i + 4).map(async ({ source, destination }) => {
    const response = await request(`${source}?utm_source=route-audit&gclid=audit-check`);
    assert.equal(response.status, 308, source);
    const location = new URL(response.headers.get("location"), origin);
    assert.equal(location.pathname, destination, source);
    assert.equal(location.searchParams.get("utm_source"), "route-audit");
    assert.equal(location.searchParams.get("gclid"), "audit-check");
    assert.equal(location.searchParams.size, 2);
    await response.body?.cancel();
    await checkPage(destination);
    console.log(`PASS ${source} -> 308 -> 200 ${destination}`);
  }));
}

await checkPage("/dholera-updates/blogs/ahmedabad-dholera-expressway-plot-price-growth-dholera");
for (const section of ["blogs", "latest-updates"]) {
  const path = `/dholera-updates/${section}/unknown-article-route-audit`;
  const response = await request(path);
  assert.equal(response.status, 404, `Unknown article: ${path}`);
  await response.body?.cancel();
}
console.log("PASS valid expressway article and real 404s for unknown articles");

const sitemap = await request("/sitemap.xml");
assert.equal(sitemap.status, 200);
const xml = await sitemap.text();
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
assert.ok(urls.length > 0);
for (const url of urls) {
  assert.equal(new URL(url).origin, canonicalOrigin);
  assert.equal(getArticleRouteDestination(new URL(url).pathname), undefined, url);
}
for (const { destination } of articleRouteRedirects) {
  assert.ok(urls.includes(canonicalOrigin + destination), `Sitemap: ${destination}`);
}
console.log(`PASS sitemap: ${urls.length} canonical URLs, all moved articles present`);

const home = await request("/");
assert.equal(home.status, 200);
const html = await home.text();
// Inline styles have a data-href containing several CSS filenames. It is
// metadata, not a URL requested by the browser; inspect resource tags only.
const resources = [...new Set([...html.matchAll(/<(?:script|img|link)\b[^>]*\s(?:src|href)="(\/_next\/(?:static\/|image\?)[^"]+)"/gi)]
  .map(match => match[1].replaceAll("&amp;", "&")))];
assert.ok(resources.length > 0, "Homepage must reference its Next.js assets");
for (const resource of [...resources, "/favicon.ico", "/robots.txt"]) {
  const response = await request(resource);
  assert.equal(response.status, 200, resource);
  await response.body?.cancel();
}
console.log(`PASS homepage, ${resources.length} referenced assets, favicon and robots.txt`);

// Locally, exercise the public Host/proxy headers without contacting the live site.
if (["localhost", "127.0.0.1"].includes(new URL(origin).hostname)) {
  // Use node:http here: newer fetch versions ignore an overridden Host header.
  const publicHostRequest = (path, host) => new Promise((resolve, reject) => {
    const req = http.get(new URL(path, origin), {
      headers: { host, "x-forwarded-proto": "http" },
    }, response => {
      response.resume();
      resolve({ status: response.statusCode, location: response.headers.location });
    });
    req.setTimeout(30000, () => req.destroy(new Error("Resource redirect check timed out")));
    req.on("error", reject);
  });
  for (const path of [
    "/_next/image?url=/_next/static/media/example.webp&w=1920&q=85",
    "/_next/static/media/example.woff2", "/_next/static/css/example.css?dpl=release",
    "/favicon.ico", "/sitemap.xml", "/robots.txt",
  ]) {
    for (const host of ["dholeratimes.com", "www.dholeratimes.com"]) {
      const response = await publicHostRequest(path, host);
      assert.equal(response.status, 301, `${host}${path}`);
      const destination = new URL(response.location);
      const expected = new URL(path, canonicalOrigin);
      assert.equal(destination.origin, canonicalOrigin);
      assert.equal(destination.pathname, expected.pathname);
      assert.deepEqual([...destination.searchParams], [...expected.searchParams]);
    }
  }
  console.log("PASS HTTP/non-www resources normalize to HTTPS www with intact parameters");
}
