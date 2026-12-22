import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");

test("different articles share two bounded caches while retaining order, exclusions and card counts", async () => {
  const posts = Array.from({ length: 6 }, (_, i) => ({ slug: { current: `post-${i}` }, title: `Post ${i}` }));
  const calls = [];
  const caches = [];
  const mocks = {
    "./api": Object.fromEntries(["getblogs", "getNews"].map((name) => [name, async (...args) => {
      calls.push({ name, args });
      return posts;
    }])),
    "next/cache": { unstable_cache(fn, key, options) {
      caches.push({ key, options });
      let value;
      return (...args) => {
        assert.equal(args.length, 0, "article slugs must not create persistent cache keys");
        return value ||= fn();
      };
    } },
  };
  const { code } = transformSync(readFileSync(new URL("../src/sanity/lib/recommendations.js", import.meta.url), "utf8"), {
    filename: "recommendations.js", jsc: { parser: { syntax: "ecmascript" } }, module: { type: "commonjs" },
  });
  const compiledModule = { exports: {} };
  vm.runInNewContext(code, { module: compiledModule, exports: compiledModule.exports, require: (name) => mocks[name] });
  const { getBlogRecommendations, getNewsRecommendations } = compiledModule.exports;
  for (const slug of [null, "post-0", "post-3", "older-article"]) {
    for (const getCards of [getBlogRecommendations, getNewsRecommendations]) {
      for (const limit of [3, 5]) {
        const result = await getCards(slug, limit);
        assert.deepEqual(result, posts.filter((post) => post.slug.current !== slug).slice(0, limit));
      }
    }
  }
  assert.deepEqual(calls, [{ name: "getblogs", args: [6] }, { name: "getNews", args: [6] }]);
  assert.equal(caches.length, 2);
  assert.deepEqual(Array.from(caches, ({ options }) => [...options.tags]), [["dholera-blogs"], ["dholera-news"]]);
  assert.ok(caches.every(({ options }) => options.revalidate === 3600));
  assert.equal(posts.length, 6, "selection must not mutate the cached lists");
});
