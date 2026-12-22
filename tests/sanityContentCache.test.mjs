import assert from "node:assert/strict";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createContentCache } from "../src/lib/sanityContentCache.mjs";
import { ContentUnavailableError } from "../src/lib/sanityAvailability.mjs";

const quota = () => Object.assign(new Error("plan_limit_reached - API Requests quota limit reached"), { statusCode: 402 });
const unavailable = error => error instanceof ContentUnavailableError;

async function setup(t) {
  const directory = await mkdtemp(join(tmpdir(), "dt-sanity-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  let time = 1000000;
  let respond = async () => [{ title: "Saved article" }];
  let calls = 0;
  const options = {
    directory,
    namespace: { projectId: "project", dataset: "production", apiVersion: "2025-01-28" },
    now: () => time,
    logger: { warn() {} },
    fetcher: async (...args) => { calls++; return respond(...args); },
  };
  return {
    cache: createContentCache(options),
    restart: (overrides = {}) => createContentCache({ ...options, ...overrides }),
    directory,
    get calls() { return calls; },
    advance(ms) { time += ms; },
    respondWith(fn) { respond = fn; },
  };
}

test("successful public reads are reused across requests and restarts without sharing mutable results", async t => {
  const app = await setup(t);
  const first = await app.cache.fetch("query", { b: 2, a: 1 });
  first[0].title = "mutated";
  assert.equal((await app.cache.fetch("query", { a: 1, b: 2 }))[0].title, "Saved article");
  assert.equal((await app.restart().fetch("query", { a: 1, b: 2 }))[0].title, "Saved article");
  assert.equal(app.calls, 1);
});

test("expired saved content survives quota exhaustion, suppresses other queries, then refreshes after recovery", async t => {
  const app = await setup(t);
  await app.cache.fetch("article");
  app.advance(300001);
  app.respondWith(async () => { throw quota(); });
  assert.equal((await app.cache.fetch("article"))[0].title, "Saved article");
  await assert.rejects(app.cache.fetch("uncached article"), unavailable);
  assert.equal((await app.cache.fetch("article"))[0].title, "Saved article");
  assert.equal(app.calls, 2);
  app.advance(15 * 60000);
  app.respondWith(async () => [{ title: "Recovered article" }]);
  assert.equal((await app.cache.fetch("article"))[0].title, "Recovered article");
  assert.equal((await app.restart().fetch("article"))[0].title, "Recovered article");
  assert.equal(app.calls, 3);
});

test("a cold outage throws a safe temporary error without saving empty content or a false missing article", async t => {
  const app = await setup(t);
  app.respondWith(async () => { throw quota(); });
  await assert.rejects(app.cache.fetch("new article"), unavailable);
  await assert.rejects(app.cache.fetch("other article"), unavailable);
  assert.equal(app.calls, 1);
  assert.deepEqual(await readdir(app.directory), []);
});

test("disk snapshots survive a process restart during a quota outage", async t => {
  const app = await setup(t);
  await app.cache.fetch("article");
  app.advance(300001);
  app.respondWith(async () => { throw quota(); });
  assert.equal((await app.restart().fetch("article"))[0].title, "Saved article");
});

test("concurrent visitors and metadata share a single cold CMS request", async t => {
  const app = await setup(t);
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  app.respondWith(async () => { await gate; return ["shared"]; });
  const requests = Array.from({ length: 20 }, () => app.cache.fetch("article"));
  release();
  assert.ok((await Promise.all(requests)).every(result => result[0] === "shared"));
  assert.equal(app.calls, 1);
});

test("webhook invalidation refreshes fresh entries but retains last-good data if the CMS is unavailable", async t => {
  const app = await setup(t);
  await app.cache.fetch("article");
  app.advance(1);
  await app.cache.invalidate();
  app.advance(1);
  app.respondWith(async () => [{ title: "Changed article" }]);
  assert.equal((await app.restart().fetch("article"))[0].title, "Changed article");
  app.advance(1);
  await app.cache.invalidate();
  app.respondWith(async () => { throw quota(); });
  assert.equal((await app.cache.fetch("article"))[0].title, "Changed article");
  assert.equal(app.calls, 3);
});

test("expired misses and overly old snapshots never become outage 404s or unlimited stale content", async t => {
  const app = await setup(t);
  app.respondWith(async () => null);
  assert.equal(await app.cache.fetch("missing"), null);
  app.advance(300001);
  app.respondWith(async () => { throw quota(); });
  await assert.rejects(app.cache.fetch("missing"), unavailable);

  const fresh = await setup(t);
  await fresh.cache.fetch("article");
  fresh.advance(30 * 24 * 60 * 60 * 1000 + 1);
  fresh.respondWith(async () => { throw quota(); });
  await assert.rejects(fresh.cache.fetch("article"), unavailable);
});

test("network errors back off briefly while bad queries and authentication errors stay visible to operators", async t => {
  const app = await setup(t);
  await app.cache.fetch("article");
  app.advance(300001);
  for (const statusCode of [400, 401, 403]) {
    const error = Object.assign(new Error("configuration error"), { statusCode });
    app.respondWith(async () => { throw error; });
    await assert.rejects(app.cache.fetch("article"), error);
  }
  app.respondWith(async () => { throw new TypeError("fetch failed"); });
  assert.equal((await app.cache.fetch("article"))[0].title, "Saved article");
  const before = app.calls;
  await assert.rejects(app.cache.fetch("uncached"), unavailable);
  assert.equal(app.calls, before);
  app.advance(30000);
  app.respondWith(async () => ["recovered"]);
  assert.deepEqual(await app.cache.fetch("article"), ["recovered"]);
});

test("read-only storage still serves successful reads from the bounded memory cache", async t => {
  const app = await setup(t);
  const file = join(app.directory, "file-instead-of-directory");
  await writeFile(file, "occupied");
  const cache = app.restart({ directory: file });
  await cache.fetch("article");
  app.advance(1);
  await cache.invalidate();
  app.advance(1);
  app.respondWith(async () => [{ title: "Updated in memory" }]);
  assert.equal((await cache.fetch("article"))[0].title, "Updated in memory");
  app.advance(300001);
  app.respondWith(async () => { throw quota(); });
  assert.equal((await cache.fetch("article"))[0].title, "Updated in memory");
});

test("datasets and query parameters never share snapshots", async t => {
  const app = await setup(t);
  await app.cache.fetch("article", { slug: "first" });
  app.respondWith(async () => { throw quota(); });
  await assert.rejects(app.restart({ namespace: "another project" }).fetch("article", { slug: "first" }), unavailable);
  await assert.rejects(app.cache.fetch("article", { slug: "second" }), unavailable);
});

test("a webhook arriving during an in-flight fetch keeps that old response expired", async t => {
  const app = await setup(t);
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  app.respondWith(async () => { await gate; return ["before publish"]; });
  const fetching = app.cache.fetch("article");
  // Wait until the actual transport begins, after the asynchronous disk read.
  while (!app.calls) await new Promise(resolve => setImmediate(resolve));
  app.advance(1);
  await app.cache.invalidate();
  app.advance(1);
  release();
  assert.deepEqual(await fetching, ["before publish"]);
  app.respondWith(async () => ["after publish"]);
  assert.deepEqual(await app.cache.fetch("article"), ["after publish"]);
  assert.equal(app.calls, 2);
});

test("delivery completion persists across restarts without expiring refetched content again", async t => {
  const app = await setup(t);
  await app.cache.fetch("article");
  app.advance(1);
  let invalidations = 0;
  assert.equal(await app.cache.invalidate({ eventId: "delivery" }, () => { invalidations++; }), true);
  app.advance(1);
  await app.cache.fetch("article");
  const restarted = app.restart();
  assert.equal(await restarted.invalidate({ eventId: "delivery" }, () => { invalidations++; }), false);
  await restarted.fetch("article");
  assert.equal(invalidations, 1);
  assert.equal(app.calls, 2);
  assert.equal(await restarted.invalidate({ eventId: "different-delivery" }), true);
});

test("concurrent retries share one invalidation, and incomplete invalidations remain retryable", async t => {
  const app = await setup(t);
  let invalidations = 0;
  const results = await Promise.all(Array.from({ length: 20 }, () =>
    app.cache.invalidate({ eventId: "concurrent" }, () => { invalidations++; })));
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(invalidations, 1);
  await assert.rejects(app.cache.invalidate({ eventId: "retryable" }, () => { throw new Error("Next invalidation failed"); }));
  assert.equal(await app.restart().invalidate({ eventId: "retryable" }, () => { invalidations++; }), true);
  assert.equal(invalidations, 2);
});

test("manual invalidation is never suppressed and delivery keys expire after one day", async t => {
  const app = await setup(t);
  assert.equal(await app.cache.invalidate({ eventId: "delivery" }), true);
  assert.equal(await app.cache.invalidate(), true);
  assert.equal(await app.cache.invalidate(), true);
  assert.equal(await app.cache.invalidate({ eventId: "delivery" }), false);
  app.advance(24 * 60 * 60 * 1000);
  assert.equal(await app.cache.invalidate({ eventId: "delivery" }), true);
});
