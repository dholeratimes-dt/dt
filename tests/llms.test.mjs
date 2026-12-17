import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");
const { code } = transformSync(
  readFileSync(new URL("../src/app/llms.txt/route.js", import.meta.url), "utf8"),
  {
    filename: "llms-route.js",
    jsc: { parser: { syntax: "ecmascript" }, target: "es2020" },
    module: { type: "commonjs" },
  },
);

function loadRoute(pages) {
  const module = { exports: {} };
  let sitemapCalls = 0;
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    URL,
    Response,
    require(name) {
      if (name === "../sitemap.js") {
        return {
          __esModule: true,
          default: async () => { sitemapCalls += 1; return pages; },
        };
      }
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  return { route: module.exports, getSitemapCalls: () => sitemapCalls };
}

test("llms.txt lists every current canonical sitemap URL and refreshes dynamically", async () => {
  const pages = [
    { url: "https://www.dholeratimes.com/" },
    { url: "https://www.dholeratimes.com/dholera-updates/blogs/new-published-blog" },
    { url: "https://www.dholeratimes.com/dholera-updates/latest-updates/new-published-news" },
    { url: "https://www.dholeratimes.com/dholera-sir/new-infrastructure-page" },
    { url: "https://www.dholeratimes.com/register/new-public-event" },
    { url: "https://www.dholeratimes.com/legal-document/new-legal-guide" },
  ];
  const { route, getSitemapCalls } = loadRoute(pages);
  const response = await route.GET();
  const body = await response.text();

  assert.equal(route.revalidate, 60);
  assert.equal(response.headers.get("content-type"), "text/plain; charset=utf-8");
  assert.equal(getSitemapCalls(), 1);
  for (const { url } of pages) assert.ok(body.includes(`](${url})`), url);
  assert.match(body, /## Blogs/);
  assert.match(body, /## News and Updates/);
  assert.match(body, /## Dholera SIR and Infrastructure/);
  assert.match(body, /## Events/);
  assert.match(body, /## Legal Documents/);
});
