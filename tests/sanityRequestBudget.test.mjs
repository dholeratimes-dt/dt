import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";
import { createContentCache } from "../src/lib/sanityContentCache.mjs";
import * as availability from "../src/lib/sanityAvailability.mjs";
import { getBlogRecency } from "../src/lib/blogDates.js";
import { redirectQuery } from "../src/lib/redirectQuery.mjs";

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");
const { parse, evaluate } = require("groq-js");

function load(file, mocks) {
  const { code } = transformSync(readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8"), {
    filename: file, jsc: { parser: { syntax: "ecmascript" }, target: "es2020" },
    module: { type: "commonjs" },
  });
  const module = { exports: {} };
  vm.runInNewContext(code, {
    module, exports: module.exports, process: { env: {} },
    require(name) {
      if (!(name in mocks)) throw new Error(`Unexpected import: ${name}`);
      return mocks[name];
    },
  });
  return module.exports;
}

const post = {
  _id: "published", _type: "post", site: "dholera-times",
  author: { _ref: "dt" }, categories: [{ _ref: "blog" }],
  title: "Published article", slug: { current: "known-article" },
};
const dataset = [
  { _id: "dt", _type: "author", name: "Dholera Times" },
  { _id: "blog", _type: "category", title: "Blog" },
  post,
  { ...post, _id: "hidden", slug: { current: "hidden-article" }, noIndex: true },
  { ...post, _id: "nested-hidden", slug: { current: "nested-hidden" }, seo: { noIndex: true } },
  { ...post, _id: "drafts.published", slug: { current: "draft-only" } },
  { ...post, _id: "versions.release.published", slug: { current: "release-only" } },
  { ...post, _id: "other", slug: { current: "other-site" }, site: "another-site" },
  { ...post, _id: "no-author", slug: { current: "other-author-article" }, author: null },
  { ...post, _id: "empty-slug", slug: { current: "" } },
  { ...post, _id: "hash-slug", slug: { current: "#" } },
];

async function setup(t, documents = dataset) {
  const directory = await mkdtemp(join(tmpdir(), "dt-request-budget-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  let now = 1000000;
  let transportConfig;
  const calls = [];
  const base = load("sanity/lib/publishedContent.js", {
    "server-only": {},
    "../env": { projectId: "testproject", dataset: "public", apiVersion: "2025-01-28", token: "must-not-be-inherited" },
    "@sanity/client": { createClient(config) {
      transportConfig = config;
      return { config: () => config, async fetch(query, params, options) {
        calls.push({ query, params, options });
        return (await evaluate(parse(query), { dataset: documents, params })).get();
      } };
    } },
    "../../lib/sanityContentCache.mjs": { createContentCache: options => createContentCache({ ...options, directory, now: () => now }) },
  });
  const client = load("sanity/lib/publicClient.js", {
    "server-only": {}, "./publishedContent": base,
    // Deliberately bypass Next's outer cache: the real durable layer must
    // limit transport calls even during page regeneration or after a restart.
    "next/cache": { unstable_cache: fn => fn },
  }).client;
  const index = load("sanity/lib/postIndex.js", {
    "./publicClient": { client }, "../../lib/sanityAvailability.mjs": availability,
  });
  const api = load("sanity/lib/api.js", {
    "./publicClient": { client }, "./postIndex": index,
    "../../lib/blogDates": { getBlogRecency },
    "../../lib/contentLinks": { resolvePostLinks: value => value },
  });
  return { client, index, api, calls, base, get transportConfig() { return transportConfig; }, advance(ms) { now += ms; } };
}

test("public transport always uses anonymous published CDN reads with stable request tags and no retries", async t => {
  const app = await setup(t);
  await app.index.getPublishedPostIndex();
  assert.equal(app.transportConfig.useCdn, true);
  assert.equal(app.transportConfig.perspective, "published");
  assert.equal(app.transportConfig.maxRetries, 0);
  assert.equal(app.transportConfig.timeout, 5000);
  assert.equal(app.transportConfig.token, undefined);
  assert.equal(app.transportConfig.requestTagPrefix, "dholera-times.public");
  assert.match(app.calls[0].options.tag, /^query-[a-f0-9]{16}$/);
});

test("200 different crawler misses share one catalog query and no detail queries; real and noindex articles still load", async t => {
  const app = await setup(t);
  const missing = await Promise.all(Array.from({ length: 200 }, (_, i) => app.api.getBlogBySlug(`crawler-miss-${i}`)));
  assert.ok(missing.every(value => value === null));
  assert.equal(app.calls.length, 1);
  const index = await app.index.getPublishedPostIndex();
  assert.deepEqual(Array.from(index, row => row.slug).sort(), ["hidden-article", "known-article", "nested-hidden", "other-author-article"]);
  assert.ok(index.filter(row => row.noIndex).length === 2, "noindex controls discovery, not access to the article");
  const real = await Promise.all(Array.from({ length: 20 }, () => app.api.getBlogBySlug("known-article")));
  assert.ok(real.every(value => value.title === "Published article"));
  assert.equal(app.calls.length, 2, "metadata and simultaneous visitors share the detail request");
  assert.ok(await app.api.getBlogBySlug("hidden-article"));
  assert.ok(await app.api.getBlogBySlug("other-author-article"), "author changes must not break existing direct article URLs");
  assert.equal(await app.api.getNewsBySlug("known-article"), null, "category mismatches do not query the CMS");
  assert.equal(app.calls.length, 4);
});

test("middleware and rendered links share the exact redirect snapshot across hourly refreshes and publish invalidation", async t => {
  const app = await setup(t);
  const redirects = load("lib/sanity.redirects.js", {
    "@/sanity/lib/publicClient": { client: app.client }, "./redirectQuery.mjs": { redirectQuery },
  });
  const params = { site: "dholera-times", contentSite: "dholera-times" };
  const middlewareRead = () => app.base.contentCache.fetch(redirectQuery, params, { ttlMs: 3600000 });
  await Promise.all([middlewareRead(), redirects.getRedirects(), redirects.getRedirects()]);
  assert.equal(app.calls.length, 1);
  for (let minute = 1; minute < 60; minute++) {
    app.advance(60000);
    await middlewareRead();
    await redirects.getRedirects();
  }
  assert.equal(app.calls.length, 1, "minute-by-minute page requests cannot produce minute-by-minute CMS requests");
  app.advance(60000);
  await middlewareRead();
  await redirects.getRedirects();
  assert.equal(app.calls.length, 2);
  app.advance(1);
  await app.base.contentCache.invalidate();
  app.advance(1);
  await redirects.getRedirects();
  await middlewareRead();
  assert.equal(app.calls.length, 3, "a publish expires the shared snapshot before its hourly TTL");
});

test("catalog outages allow the existing article fallback to handle availability", async () => {
  const index = load("sanity/lib/postIndex.js", {
    "./publicClient": { client: { fetch: async () => { throw new availability.ContentUnavailableError(); } } },
    "../../lib/sanityAvailability.mjs": availability,
  });
  assert.equal(await index.hasPublishedPost("known-article", "Blog"), true);
});

test("project cards cannot fetch another site's documents from the shared dataset", async t => {
  const info = { ...post, _id: "project-info", categories: [{ _ref: "info-category" }], body: ["not needed for cards"] };
  const app = await setup(t, [
    ...dataset,
    { _id: "info-category", _type: "category", title: "project-Info" },
    info,
    { ...info, _id: "other-project-info", site: "bookmyassets" },
    { ...info, _id: "drafts.project-info" },
    { ...info, _id: "versions.release.project-info" },
  ]);
  const cards = await app.api.getProjectInfo({ includeBody: false });
  assert.equal(cards.length, 1);
  assert.equal(cards[0]._id, "project-info");
  assert.equal(cards[0].body, undefined);
  await app.api.getProjectInfo({ includeBody: false });
  assert.equal(app.calls.length, 1);
});
