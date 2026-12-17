import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import { resolveBlogDates } from "../src/lib/blogDates.js";
import { articleRouteRedirects } from "../src/lib/articleRoutes.mjs";
import { createRedirectResolver } from "../src/lib/redirectRoutes.mjs";

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");
const { code } = transformSync(
  readFileSync(new URL("../src/app/sitemap.js", import.meta.url), "utf8"),
  {
    filename: "sitemap.js",
    jsc: { parser: { syntax: "ecmascript" }, target: "es2020" },
    module: { type: "commonjs" },
  },
);

async function generate({ blogs = [], updates = [], aboutDholera = [], redirects = [], legalPosts = [], events = [] } = {}) {
  const calls = [];
  const module = { exports: {} };
  vm.runInNewContext(code, {
    module, exports: module.exports, URL,
    require(name) {
      if (name === "@/lib/redirectRoutes.mjs") return { createRedirectResolver };
      if (name === "@/lib/blogDates") return { resolveBlogDates };
      if (name === "@/sanity/lib/legalDocumentation") return {
        LEGAL_DOCUMENT_PATH: "/legal-document",
        getLegalDocumentationPosts: async () => legalPosts,
      };
      if (name !== "@/sanity/lib/client") throw new Error(`Unexpected import: ${name}`);
      return { client: { fetch: async (query, params, options) => {
        calls.push({ query, params, options });
        if (query.includes('_type == "redirect"')) return redirects;
        if (query.includes('_type == "event"')) return events;
        if (query.includes('"Blog" in categories')) return blogs;
        if (query.includes('"News" in categories')) return updates;
        if (query.includes('"project-Info" in categories')) return aboutDholera;
        throw new Error(`Unexpected query: ${query}`);
      } } };
    },
  });
  const pages = JSON.parse(JSON.stringify(await module.exports.default()));
  return { pages, calls };
}

const base = "https://www.dholeratimes.com";
const auditedPaths = [
  "/dholera-sir/about-dholera-sir",
  "/dholera-sir/mega-industries-in-dholera",
  "/dholera-updates/latest-updates/ahmedabad-dholera-expressway-december-2025",
  "/dholera-updates/blogs/dholera-international-airport-project",
  "/dholera-updates/latest-updates/dholera-international-airport-latest-news-2025",
];
const post = (slug) => ({
  slug,
  createdAt: "2026-10-01T09:00:00.000Z",
  publishedAt: "2026-11-01T09:00:00.000Z",
  _updatedAt: "2026-11-11T09:00:00.000Z",
});
const content = {
  blogs: [
    "dholera-international-airport-project",
    "what-is-dholera-sir-real-estate-investment-benefits",
    "the-top-10-companies-invested-in-dholera-smart-city",
    "about-dholera-sir", // Same slug, different section: this URL stays valid.
    "unrelated-blog",
  ].map(post),
  updates: [
    "ahmedabad-dholera-expressway-december-2025",
    "dholera-international-airport-latest-news-2025",
    "dholera-expressway-inauguration-gujarat-20000-cr-projects",
    "dholera-international-airport-nears-completion",
    "unrelated-news",
  ].map(post),
  aboutDholera: [
    "about-dholera-sir", "mega-industries-in-dholera",
    "international-airport-dholera", "unrelated-sir-page",
  ].map(post),
};

test("the five audited URLs are excluded and every other sitemap entry keeps its metadata", async () => {
  const { pages: before } = await generate(content);
  const { pages: after } = await generate({
    ...content,
    redirects: auditedPaths.map((source) => ({ source, destination: "/final-article", permanent: true })),
  });
  assert.equal(after.length, before.length - 5);
  for (const path of auditedPaths) assert.ok(!after.some(({ url }) => url === base + path), path);
  for (const entry of before) {
    if (auditedPaths.includes(new URL(entry.url).pathname)) continue;
    assert.deepEqual(after.find(({ url }) => url === entry.url), entry, entry.url);
  }
  assert.ok(after.some(({ url }) => url === `${base}/dholera-updates/blogs/about-dholera-sir`));
});

test("new CMS redirect sources are excluded automatically, including temporary redirects", async () => {
  const { pages } = await generate({
    blogs: [post("future-moved-post"), post("future-moved-post-followup")],
    redirects: [{ source: "/dholera-updates/blogs/future-moved-post", destination: "/final-article", permanent: false }],
  });
  assert.ok(!pages.some(({ url }) => url.endsWith("/future-moved-post")));
  assert.ok(pages.some(({ url }) => url.endsWith("/future-moved-post-followup")));
});

test("moved articles only appear at their confirmed destination, even if the CMS still lists an old category", async () => {
  const posts = articleRouteRedirects.map(({ source }) => post(source.split("/").at(-1)));
  const { pages } = await generate({ blogs: posts, updates: posts });
  for (const { source, destination } of articleRouteRedirects) {
    assert.ok(!pages.some(({ url }) => url === base + source), source);
    assert.equal(pages.filter(({ url }) => url === base + destination).length, 1, destination);
  }
  assert.equal(new Set(pages.map(({ url }) => url)).size, pages.length);
});

test("legal articles appear once at their canonical URL and unrelated blogs stay unchanged", async () => {
  const { pages } = await generate({
    blogs: [post("legal-guide"), post("hidden-guide"), post("ordinary-blog")],
    legalPosts: [
      { ...post("legal-guide"), slug: { current: "legal-guide" } },
      { ...post("hidden-guide"), slug: { current: "hidden-guide" }, noIndex: true },
    ],
  });
  assert.ok(pages.some(({ url }) => url === `${base}/legal-document/legal-guide`));
  assert.ok(!pages.some(({ url }) => url === `${base}/dholera-updates/blogs/legal-guide`));
  assert.equal(pages.filter(({ url }) => url.endsWith("/legal-guide")).length, 1);
  assert.deepEqual(pages.find(({ url }) => url.endsWith("/ordinary-blog")), {
    url: `${base}/dholera-updates/blogs/ordinary-blog`,
    lastModified: resolveBlogDates(post("ordinary-blog")).modificationDate,
    changeFrequency: "daily",
    priority: 0.8,
  });
  assert.ok(!pages.some(({ url }) => url.endsWith("/hidden-guide")));
});

test("guides removed from the legal collection keep their original blog URL", async () => {
  const { pages } = await generate({ blogs: [post("removed-legal-guide")] });
  assert.ok(pages.some(({ url }) => url === `${base}/dholera-updates/blogs/removed-legal-guide`));
  assert.ok(!pages.some(({ url }) => url === `${base}/legal-document/removed-legal-guide`));
});

test("published events are included at their public registration URLs", async () => {
  const { pages, calls } = await generate({
    events: [{ slug: "dholera-investment-webinar", _updatedAt: "2026-11-11T09:00:00.000Z" }],
  });
  assert.ok(pages.some(({ url }) => url === `${base}/register/dholera-investment-webinar`));
  const eventQuery = calls.find(({ query }) => query.includes('_type == "event"')).query;
  assert.ok(eventQuery.includes('author->name == "Dholera Times"'));
  assert.ok(eventQuery.includes('!(_id in path("drafts.**"))'));
  assert.ok(eventQuery.includes('!(_id in path("versions.**"))'));
});

test("disabled CMS cycles do not remove crawlable pages or reverse a legal canonical", async () => {
  const { pages } = await generate({
    blogs: [post("first"), post("second"), post("legal-guide")],
    legalPosts: [{ ...post("legal-guide"), slug: { current: "legal-guide" } }],
    redirects: [
      { source: "/dholera-updates/blogs/first", destination: "/dholera-updates/blogs/second", permanent: true },
      { source: "/dholera-updates/blogs/second", destination: "/dholera-updates/blogs/first", permanent: true },
      { source: "/legal-document/legal-guide", destination: "/dholera-updates/blogs/legal-guide", permanent: true },
    ],
  });
  for (const path of ["/dholera-updates/blogs/first", "/dholera-updates/blogs/second", "/legal-document/legal-guide"]) {
    assert.ok(pages.some(({ url }) => url === base + path), path);
  }
  assert.ok(!pages.some(({ url }) => url === `${base}/dholera-updates/blogs/legal-guide`));
});

test("sitemap queries stay scoped to this site, preserve noindex exclusions and cache for 60 seconds", async () => {
  const { pages, calls } = await generate();
  assert.equal(pages.length, 12, "indexable static pages and the legal document page remain");
  assert.ok(pages.some(({ url }) => url === `${base}/legal-document`));
  for (const path of ["/copyright", "/policies/privacy", "/policies/termsandconditions"]) {
    assert.ok(pages.some(({ url }) => url === `${base}${path}`), path);
  }
  assert.equal(calls.length, 5);
  for (const { query, options } of calls) {
    assert.equal(options.next.revalidate, 60);
    if (query.includes('_type == "event"')) {
      assert.ok(query.includes('author->name == "Dholera Times"'));
      continue;
    }
    assert.ok(query.includes('site == "dholera-times"'));
    if (query.includes('_type == "post"')) {
      assert.ok(query.includes("coalesce(seo.noIndex, noIndex, false) == false"));
      assert.ok(query.includes('author->name == "Dholera Times"'));
      assert.ok(query.includes('!(_id in path("drafts.**"))'));
      assert.ok(query.includes('!(_id in path("versions.**"))'));
      assert.ok(!query.includes('"Updates" in categories'));
    }
  }
});
