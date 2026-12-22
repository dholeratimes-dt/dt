import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createContentCache } from "../src/lib/sanityContentCache.mjs";
import { ignoredSanityEvent } from "../src/lib/sanityWebhook.mjs";

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");
const { code } = transformSync(readFileSync(new URL("../src/app/(main)/api/revalidate/route.js", import.meta.url), "utf8"), {
  filename: "route.js",
  jsc: { parser: { syntax: "ecmascript" }, target: "es2020" },
  module: { type: "commonjs" },
});

function setup(expectedSecret, cache) {
  const calls = [];
  const module = { exports: {} };
  vm.runInNewContext(code, {
    module, exports: module.exports,
    process: { env: { REVALIDATION_SECRET: expectedSecret,
      NEXT_PUBLIC_SANITY_PROJECT_ID: "project", NEXT_PUBLIC_SANITY_DATASET: "production" } },
    require(name) {
      if (name === "next/cache") return {
        revalidateTag: tag => calls.push(["tag", tag]),
        revalidatePath: path => calls.push(["path", path]),
      };
      if (name === "next/server") return { NextResponse: { json: Response.json } };
      if (name === "@/lib/sanityWebhook.mjs") return { ignoredSanityEvent };
      if (name === "@/sanity/lib/publicClient") return {
        invalidateContentCache: async (options, onInvalidate) => {
          const invalidate = () => { calls.push(["snapshots"]); return onInvalidate(); };
          if (cache) return cache.invalidate(options, invalidate);
          await invalidate();
          return true;
        },
      };
      throw new Error(name);
    },
  });
  return {
    calls,
    post(query = "", { body, raw, headers = {} } = {}) {
      const request = new Request(`https://www.dholeratimes.com/api/revalidate${query}`, {
        method: "POST", headers, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
      });
      request.nextUrl = new URL(request.url);
      return module.exports.POST(request);
    },
  };
}

test("missing, empty and incorrect webhook secrets cannot expire cached content", async () => {
  for (const configured of [undefined, "", "configured-test-secret"]) {
    const app = setup(configured);
    for (const query of ["", "?secret=", "?secret=incorrect"]) {
      assert.equal((await app.post(query)).status, 401);
    }
    assert.deepEqual(app.calls, []);
  }
});

test("drafts, release versions, contact submissions and other datasets do not expire public content", async () => {
  for (const options of [
    { body: { _id: "drafts.article", _type: "post" } },
    { body: { _id: "versions.release.article", _type: "post" } },
    { headers: { "sanity-document-id": "drafts.article" } },
    { body: { _id: "lead", _type: "contact" } },
    { headers: { "sanity-project-id": "another-project" } },
    { headers: { "sanity-dataset": "another-dataset" } },
    { body: { before: { _type: "post", site: "bookmyassets" }, after: { _type: "post", site: "bookmyassets" } } },
    { body: { before: { _type: "post", site: "bookmyassets" }, after: null } },
  ]) {
    const app = setup("secret");
    const response = await app.post("?secret=secret", options);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).revalidated, false);
    assert.deepEqual(app.calls, []);
  }
});

test("published changes, deletes, site moves and incomplete legacy projections still invalidate", async () => {
  for (const body of [
    { _id: "article", _type: "post", site: "dholera-times" },
    { before: { _id: "article", _type: "post", site: "dholera-times" }, after: null },
    { before: { _type: "post", site: "dholera-times" }, after: { _type: "post", site: "bookmyassets" } },
    { before: { _type: "post", site: "bookmyassets" }, after: { _type: "post", site: "dholera-times" } },
    { _type: "post", site: "bookmyassets" }, // Previous site is unknown without before().
    { _type: "author", name: "Dholera Times" },
    {}, null, undefined,
  ]) {
    const app = setup("secret");
    const response = await app.post("?secret=secret", { body, headers: { "sanity-operation": "delete" } });
    assert.equal((await response.json()).revalidated, true);
    assert.deepEqual(app.calls[0], ["snapshots"]);
  }
});

test("malformed webhook JSON does not clear working caches", async () => {
  const app = setup("secret");
  assert.equal((await app.post("?secret=secret", { raw: "invalid JSON" })).status, 400);
  assert.deepEqual(app.calls, []);
});

test("repeated deliveries do not cause additional CMS reads, while distinct changes in one transaction still refresh", async t => {
  const directory = await mkdtemp(join(tmpdir(), "dt-webhook-budget-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  let now = 1000000;
  let fetches = 0;
  const cache = createContentCache({ directory, namespace: "public", now: () => now,
    fetcher: async () => { fetches++; return ["published"]; } });
  const app = setup("secret", cache);
  const first = { headers: { "idempotency-key": "delivery-1", "sanity-transaction-id": "transaction" } };
  const read = () => cache.fetch("article", {}, { ttlMs: 3600000 });
  await read();
  now++;
  assert.equal((await (await app.post("?secret=secret", first)).json()).revalidated, true);
  now++;
  await read();
  const invalidations = app.calls.length;
  for (let retry = 0; retry < 10; retry++) {
    assert.equal((await (await app.post("?secret=secret", first)).json()).ignored, "duplicate-delivery");
    await read();
  }
  assert.equal(fetches, 2);
  assert.equal(app.calls.length, invalidations);
  now++;
  const second = { headers: { ...first.headers, "idempotency-key": "delivery-2" } };
  assert.equal((await (await app.post("?secret=secret", second)).json()).revalidated, true);
  now++;
  await read();
  assert.equal(fetches, 3);
});

test("an authenticated webhook expires snapshots before both public and existing Next cache entries", async () => {
  const app = setup("configured-test-secret");
  const response = await app.post("?secret=configured-test-secret");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).revalidated, true);
  assert.deepEqual(app.calls[0], ["snapshots"]);
  for (const tag of ["sanity-public", "sanity-post-index", "redirect", "dholera-blogs", "dholera-news"]) {
    assert.ok(app.calls.some(([kind, value]) => kind === "tag" && value === tag));
  }
  assert.ok(app.calls.some(([kind, value]) => kind === "path" && value === "/sitemap.xml"));
  assert.ok(app.calls.some(([kind, value]) => kind === "path" && value === "/llms.txt"));
});
