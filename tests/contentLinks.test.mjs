import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import { createRedirectResolver } from "../src/lib/redirectRoutes.mjs";

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");
const { code } = transformSync(readFileSync(new URL("../src/lib/contentLinks.js", import.meta.url), "utf8"), {
  filename: "contentLinks.js", jsc: { parser: { syntax: "ecmascript" }, target: "es2020" }, module: { type: "commonjs" },
});
function load(getRedirects) {
  const module = { exports: {} };
  vm.runInNewContext(code, {
    module, exports: module.exports, console: { warn() {} },
    require(name) {
      if (name === "./sanity.redirects") return { getRedirects };
      if (name === "./redirectRoutes.mjs") return { createRedirectResolver };
      throw new Error(name);
    },
  });
  return module.exports.resolvePostLinks;
}

test("article bodies and card hrefs resolve CMS chains before server rendering without changing content", async () => {
  const resolve = load(async () => [
    { source: "/dholera-updates/blogs/old", destination: "/middle", permanent: true },
    { source: "/middle", destination: "/new", permanent: true },
  ]);
  const original = {
    title: "Original title", slug: { current: "old" },
    body: [{ _type: "block", children: [{ text: "Original text" }], markDefs: [
      { _type: "link", href: "http://dholeratimes.com/dholera-updates/blogs/old?utm_source=blog#details" },
      { _type: "link", href: "https://example.com/old" },
    ] }, { _type: "image", url: "/projects/maple" }],
  };
  const result = await resolve([original], "/dholera-updates/blogs");
  assert.equal(result[0].href, "/new");
  assert.equal(result[0].title, original.title);
  assert.equal(result[0].body[0].children[0].text, "Original text");
  assert.equal(result[0].body[0].markDefs[0].href, "/new?utm_source=blog#details");
  assert.equal(result[0].body[0].markDefs[1].href, "https://example.com/old");
  assert.equal(result[0].body[1].url, "/contact/inquiry");
  assert.ok(original.body[0].markDefs[0].href.includes("/blogs/old"), "CMS data is never mutated");
});

test("CMS outages retain content and still resolve application aliases", async () => {
  const resolve = load(async () => { throw new Error("CMS unavailable"); });
  const result = await resolve({ body: [{ markDefs: [{ href: "/pages/projects" }] }] });
  assert.equal(result.body[0].markDefs[0].href, "/dholera-updates/blogs/dholera-real-estate-market-outlook");
  assert.equal(await resolve(null), null);
});
