import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import { canonicalCasePaths, createRedirectResolver } from "../src/lib/redirectRoutes.mjs";
import { redirectQuery } from "../src/lib/redirectQuery.mjs";
import { sanityRetryDelay } from "../src/lib/sanityAvailability.mjs";

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");
const { parse, evaluate } = require("groq-js");
const source = readFileSync(new URL("../src/middleware.js", import.meta.url), "utf8");
const { code } = transformSync(source, {
  filename: "middleware.js",
  jsc: { parser: { syntax: "ecmascript" }, target: "es2020" },
  module: { type: "commonjs" },
});

function deferred() {
  let resolve, reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

function setup(env = {}) {
  let now = 1000;
  let respond = async () => [];
  const calls = [];
  const background = [];
  const module = { exports: {} };
  class Clock extends Date {
    static now() { return now; }
  }
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    Date: Clock,
    URL,
    process: { env },
    console: { warn() {} },
    require(name) {
      if (name === "./lib/sanityAvailability.mjs") return { sanityRetryDelay };
      if (name === "./lib/redirectRoutes.mjs") return { canonicalCasePaths, createRedirectResolver };
      if (name === "./lib/redirectQuery.mjs") return { redirectQuery };
      if (name === "next/server") return {
        NextResponse: {
          next: () => ({ type: "next" }),
          redirect: (url, { status }) => ({ type: "redirect", url: url.toString(), status }),
        },
      };
      if (name === "./sanity/lib/publishedContent") return {
        contentCache: {
          fetch: async (query, params, options) => { calls.push({ query, params, options }); return respond(query, params); },
        },
      };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  function nextUrl(value) {
    const url = new URL(value);
    url.clone = () => nextUrl(url.href);
    return url;
  }
  return {
    calls,
    background,
    advance(ms) { now += ms; },
    respondWith(fn) { respond = fn; },
    request(path = "/about", host = "www.dholeratimes.com", protocol = "https", headers = {}) {
      return module.exports.middleware({
        nextUrl: nextUrl(`${protocol}://${host}${path}`),
        headers: new Map([["host", host], ...Object.entries(headers)]),
      }, { waitUntil: promise => background.push(promise) });
    },
  };
}

const rule = (destination = "/new", permanent = true) => [
  { source: "/old", destination, permanent },
];

test("category-only legal posts redirect before rendering, including on a cold request", async () => {
  const app = setup();
  const post = {
    _id: "mutation", _type: "post", site: "dholera-times",
    slug: { current: "mutation-online-verification" },
    categories: [{ _ref: "legal" }], author: { _ref: "dt" },
    isLegalDocumentation: false,
  };
  const dataset = [
    { _id: "legal", _type: "category", title: "Legal Documents" },
    { _id: "dt", _type: "author", name: "Dholera Times" },
    post,
    { ...post, _id: "drafts.mutation", slug: { current: "draft-only" } },
    { ...post, _id: "other-site", site: "bookmyassets", slug: { current: "other-site" } },
  ];
  app.respondWith(async (query, params) => {
    const result = await evaluate(parse(query), { dataset, params });
    return result.get();
  });
  const response = await app.request("/dholera-updates/blogs/mutation-online-verification?utm_source=old-blog");
  assert.equal(response.status, 308);
  assert.equal(response.url, "https://www.dholeratimes.com/legal-document/mutation-online-verification?utm_source=old-blog");
  for (const slug of ["draft-only", "other-site", "ordinary-blog"]) {
    assert.equal((await app.request(`/dholera-updates/blogs/${slug}`)).type, "next");
  }
  assert.equal(app.calls.length, 1, "legal aliases share the existing redirect lookup and cache");
});

test("host normalization resolves CMS aliases before redirecting and the homepage skips the CMS", async () => {
  const app = setup();
  assert.equal((await app.request("/")).type, "next");
  assert.equal(app.calls.length, 0);
  app.respondWith(async () => rule());
  const canonical = await app.request("/old?utm_source=test", "dholeratimes.com");
  assert.equal(canonical.status, 301);
  assert.equal(canonical.url, "https://www.dholeratimes.com/new?utm_source=test");
  assert.equal(app.calls.length, 1);
});

test("HTTP and non-www resources redirect to HTTPS www without changing image parameters", async () => {
  const app = setup();
  const paths = [
    "/_next/image?url=/_next/static/media/example.webp&w=1920&q=85",
    "/_next/static/media/font.woff2", "/_next/static/css/site.css?dpl=release",
    "/favicon.ico", "/sitemap.xml", "/robots.txt", "/llms.txt", "/api/saveLead", "/studio/desk",
  ];
  for (const path of paths) {
    for (const host of ["dholeratimes.com", "www.dholeratimes.com"]) {
      const response = await app.request(path, host, "http");
      assert.equal(response.status, 301);
      assert.equal(response.url, `https://www.dholeratimes.com${path}`);
    }
    assert.equal((await app.request(path)).type, "next");
  }
  assert.equal(app.calls.length, 0, "assets and metadata never depend on the CMS");
});

test("host, protocol, slash, static rules, CMS chains and legal moves resolve in one response", async () => {
  const app = setup();
  app.respondWith(async () => [
    ...rule("/middle"),
    { source: "/middle", destination: "/final/?lang=hi", permanent: true },
    { source: "/contact/inquiry", destination: "/final-inquiry", permanent: false },
    { source: "/dholera-updates/blogs/legal-guide", destination: "/legal-document/legal-guide", statusCode: 308 },
    { source: canonicalCasePaths[0], destination: "/final-plot", permanent: true },
  ]);
  for (const host of ["www.dholeratimes.com", "dholeratimes.com"]) {
    for (const protocol of ["http", "https"]) {
      for (const [source, destination, status] of [
        ["/old/?utm_source=test&lang=en", "/final?utm_source=test&lang=hi", 301],
        ["/projects/maple/?gclid=test", "/final-inquiry?gclid=test", 302],
        ["/dholera-updates/blogs/legal-guide/", "/legal-document/legal-guide", 308],
        [`${canonicalCasePaths[0].toUpperCase()}/`, "/final-plot", 301],
      ]) {
        const response = await app.request(source, host, protocol);
        assert.equal(response.url, `https://www.dholeratimes.com${destination}`);
        assert.equal(response.status, status);
        assert.equal((await app.request(destination)).type, "next");
      }
    }
  }
});

test("slash normalization preserves case-sensitive slugs, repeated query values and local origins", async () => {
  const app = setup();
  for (const [source, expected] of [
    ["/about/?tag=a&tag=b", "/about?tag=a&tag=b"],
    ["/dholera-sir/Mixed-Case-Slug/", "/dholera-sir/Mixed-Case-Slug"],
    ["/robots.txt/", "/robots.txt"],
  ]) {
    const response = await app.request(source, "localhost:3100", "http");
    assert.equal(response.status, 308);
    assert.equal(response.url, `http://localhost:3100${expected}`);
    assert.equal((await app.request(expected, "localhost:3100", "http")).type, "next");
  }
});

test("proxy upstream addresses never appear in public redirect destinations", async () => {
  const app = setup();
  app.respondWith(async () => rule());
  const response = await app.request("/old/", "127.0.0.1:3100", "http", {
    host: "www.dholeratimes.com", "x-forwarded-proto": "https",
  });
  assert.equal(response.url, "https://www.dholeratimes.com/new");
  assert.equal(response.status, 301);
});

test("proxy HTTPS and local development do not loop", async () => {
  const app = setup();
  assert.equal((await app.request("/", "www.dholeratimes.com", "http", { "x-forwarded-proto": "https" })).type, "next");
  assert.equal((await app.request("/", "localhost:3000", "http")).type, "next");
  const response = await app.request("/", "www.dholeratimes.com", "https", { "x-forwarded-proto": "http" });
  assert.equal(response.url, "https://www.dholeratimes.com/");
  assert.equal(response.status, 301);
  const internalPort = await app.request("/about?utm_source=audit", "dholeratimes.com:3000", "http");
  assert.equal(internalPort.url, "https://www.dholeratimes.com/about?utm_source=audit");
});

test("a CMS redirect to its own path does not create a redirect loop", async () => {
  const app = setup();
  app.respondWith(async () => [{ source: "/about", destination: "/about", permanent: true }]);
  assert.equal((await app.request()).type, "next");
});

test("mixed-case versions normalize once and canonical paths never redirect to themselves", async () => {
  const app = setup();
  for (const path of canonicalCasePaths) {
    const response = await app.request(`${path.toUpperCase()}?utm_source=old`);
    assert.equal(response.status, 308);
    assert.equal(response.url, `https://www.dholeratimes.com${path}?utm_source=old`);
    assert.equal((await app.request(path)).type, "next");
  }
});

test("CMS chains redirect once and two-way cycles serve the page without redirecting", async () => {
  const app = setup();
  app.respondWith(async () => [
    { source: "/first", destination: "/second", permanent: true },
    { source: "/second", destination: "/first", permanent: true },
    { source: "/old", destination: "/middle", permanent: true },
    { source: "/middle", destination: "/new", permanent: true },
  ]);
  for (const path of ["/first", "/second"]) assert.equal((await app.request(path)).type, "next");
  const response = await app.request("/old?utm_source=blog");
  assert.equal(response.url, "https://www.dholeratimes.com/new?utm_source=blog");
  assert.equal((await app.request("/new")).type, "next");
});

test("cold requests share one lookup and retain redirect status and query strings", async () => {
  const app = setup();
  const response = deferred();
  app.respondWith(() => response.promise);
  const requests = [app.request("/old?utm_source=test"), app.request("/about")];
  assert.equal(app.calls.length, 1);
  assert.equal(app.calls[0].params.site, "dholera-times");
  assert.equal(app.calls[0].options.ttlMs, 3600000, "middleware must reuse hourly durable reads");
  response.resolve(rule("/new", false));
  const [redirect, page] = await Promise.all(requests);
  assert.equal(redirect.status, 302);
  assert.equal(redirect.url, "https://www.dholeratimes.com/new?utm_source=test");
  assert.equal(page.type, "next");
  await app.request();
  assert.equal(app.calls.length, 1);
});

test("expired rules serve immediately while one background lookup refreshes them", async () => {
  const app = setup();
  app.respondWith(async () => rule());
  await app.request();
  app.advance(60000);
  const refresh = deferred();
  app.respondWith(() => refresh.promise);
  const stale = await app.request("/old");
  assert.equal(stale.url, "https://www.dholeratimes.com/new");
  assert.equal(stale.status, 301);
  await app.request();
  assert.equal(app.calls.length, 2);
  assert.ok(app.background.length);
  refresh.resolve(rule("/updated"));
  await Promise.all(app.background);
  assert.equal((await app.request("/old")).url, "https://www.dholeratimes.com/updated");
  assert.equal(app.calls.length, 2);
});

test("failed refresh keeps successful rules and backs off before retrying", async () => {
  const app = setup();
  app.respondWith(async () => rule());
  await app.request();
  app.advance(60000);
  app.respondWith(async () => { throw new Error("CMS unavailable"); });
  assert.equal((await app.request("/old")).status, 301);
  await Promise.all(app.background);
  await app.request("/old");
  assert.equal(app.calls.length, 2);
  app.advance(30000);
  app.respondWith(async () => rule("/recovered"));
  await app.request();
  await Promise.all(app.background);
  assert.equal((await app.request("/old")).url, "https://www.dholeratimes.com/recovered");
  assert.equal(app.calls.length, 3);
});

test("a failed cold lookup serves pages and application redirects, then retries after backoff", async () => {
  const app = setup();
  app.respondWith(async () => { throw new Error("CMS unavailable"); });
  assert.equal((await app.request()).type, "next");
  const redirect = await app.request("/projects/maple?ref=outage");
  assert.equal(redirect.status, 308);
  assert.equal(redirect.url, "https://www.dholeratimes.com/contact/inquiry?ref=outage");
  await app.request();
  assert.equal(app.calls.length, 1);
  app.advance(30000);
  app.respondWith(async () => []);
  await app.request();
  await app.request();
  assert.equal(app.calls.length, 2);
});

test("cold quota failures share a lookup, preserve normalization and suppress requests for 15 minutes", async () => {
  const app = setup();
  const response = deferred();
  app.respondWith(() => response.promise);
  const requests = [app.request("/about"), app.request("/contact/inquiry")];
  response.reject(Object.assign(new Error("plan_limit_reached"), { statusCode: 402 }));
  assert.ok((await Promise.all(requests)).every(result => result.type === "next"));
  const normalized = await app.request("/about/", "dholeratimes.com", "http");
  assert.equal(normalized.url, "https://www.dholeratimes.com/about");
  assert.equal(app.calls.length, 1);
  app.advance(15 * 60000 - 1);
  await app.request();
  assert.equal(app.calls.length, 1);
  app.advance(1);
  app.respondWith(async () => rule());
  assert.equal((await app.request("/old")).url, "https://www.dholeratimes.com/new");
  assert.equal(app.calls.length, 2);
});
