import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import { contentFallback } from "./helpers/contentFallback.mjs";
import { siteRedirectRules } from "../src/lib/redirectRules.mjs";
import { articleRouteRedirects, getArticleRouteDestination } from "../src/lib/articleRoutes.mjs";
import { resolveRetiredHref } from "../src/lib/retiredRoutes.mjs";

test("the 27 misplaced article URLs redirect permanently to the confirmed section without cycles", async () => {
  assert.equal(articleRouteRedirects.length, 27);
  const redirects = siteRedirectRules;
  for (const rule of articleRouteRedirects) {
    assert.deepEqual(redirects.find(({ source }) => source === rule.source), rule);
    assert.equal(getArticleRouteDestination(rule.destination), undefined, rule.destination);
    assert.ok(!redirects.some(({ source }) => source.toLowerCase() === rule.destination), rule.destination);
    assert.equal(rule.source.split("/").at(-1), rule.destination.split("/").at(-1));
  }
  const valid = "/dholera-updates/blogs/ahmedabad-dholera-expressway-plot-price-growth-dholera";
  assert.equal(getArticleRouteDestination(valid), undefined);
  assert.equal(resolveRetiredHref(valid), valid);
  assert.equal(getArticleRouteDestination("/dholera-updates/latest-updates/unknown-article"), undefined);
});

test("rendered CMS links go straight to each moved article and preserve tracking and anchors", () => {
  for (const { source, destination } of articleRouteRedirects) {
    for (const prefix of ["", "https://www.dholeratimes.com", "http://dholeratimes.com", "//www.dholeratimes.com"]) {
      assert.equal(resolveRetiredHref(`${prefix}${source.toUpperCase()}/?utm_source=blog#details`), `${destination}?utm_source=blog#details`);
    }
    const external = `https://example.com${source}`;
    assert.equal(resolveRetiredHref(external), external);
  }
});

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");
const { code } = transformSync(readFileSync(new URL("../src/app/(main)/dholera-updates/latest-updates/[slug]/page.js", import.meta.url), "utf8"), {
  filename: "page.js",
  jsc: { parser: { syntax: "ecmascript", jsx: true }, target: "es2020" },
  module: { type: "commonjs" },
});

function loadNewsRoute(post) {
  const module = { exports: {} };
  const calls = [];
  vm.runInNewContext(code, {
    module, exports: module.exports,
    require(name) {
      if (name === "@/lib/contentFallback") return contentFallback;
      if (name === "react") return { cache: fn => fn };
      if (name === "next/cache") return { unstable_cache: fn => fn };
      if (name === "next/navigation") return { notFound() { throw new Error("NEXT_HTTP_ERROR_FALLBACK;404"); } };
      if (name === "@/sanity/lib/api") return {
        getNewsBySlug: async slug => { calls.push(slug); return post; },
        getNews: async () => { throw new Error("must not fetch sidebars for a 404"); },
        getblogs: async () => { throw new Error("must not fetch sidebars for a 404"); },
      };
      return {};
    },
  });
  return { ...module.exports, calls };
}

test("unknown news articles return a real 404 in both metadata and the page", async () => {
  const route = loadNewsRoute(null);
  for (const slug of [undefined, "unknown-article"]) {
    const params = Promise.resolve({ slug });
    await assert.rejects(route.generateMetadata({ params }), /NEXT_HTTP_ERROR_FALLBACK;404/);
    await assert.rejects(route.default({ params }), /NEXT_HTTP_ERROR_FALLBACK;404/);
  }
  assert.deepEqual(route.calls, ["unknown-article", "unknown-article"]);
});

test("published news retains its metadata and honors editorial noindex", async () => {
  for (const noIndex of [false, true]) {
    const route = loadNewsRoute({ metaTitle: "Published news", metaDescription: "Article summary", noIndex });
    const metadata = await route.generateMetadata({ params: Promise.resolve({ slug: "published-news" }) });
    assert.equal(metadata.title, "Published news");
    assert.equal(metadata.description, "Article summary");
    assert.equal(metadata.alternates.canonical, "https://www.dholeratimes.com/dholera-updates/latest-updates/published-news");
    assert.equal(metadata.robots, noIndex ? "noindex, follow" : "index, follow");
  }
});
