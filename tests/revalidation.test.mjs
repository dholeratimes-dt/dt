import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");
const { code } = transformSync(readFileSync(new URL("../src/app/(main)/api/revalidate/route.js", import.meta.url), "utf8"), {
  filename: "route.js",
  jsc: { parser: { syntax: "ecmascript" }, target: "es2020" },
  module: { type: "commonjs" },
});

function setup(expectedSecret) {
  const calls = [];
  const module = { exports: {} };
  vm.runInNewContext(code, {
    module, exports: module.exports,
    process: { env: { REVALIDATION_SECRET: expectedSecret } },
    require(name) {
      if (name === "next/cache") return {
        revalidateTag: tag => calls.push(["tag", tag]),
        revalidatePath: path => calls.push(["path", path]),
      };
      if (name === "next/server") return { NextResponse: { json: Response.json } };
      if (name === "@/sanity/lib/publicClient") return {
        invalidateContentCache: async () => calls.push(["snapshots"]),
      };
      throw new Error(name);
    },
  });
  return {
    calls,
    post(query = "") { return module.exports.POST({ nextUrl: new URL(`https://www.dholeratimes.com/api/revalidate${query}`) }); },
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

test("an authenticated webhook expires snapshots before both public and existing Next cache entries", async () => {
  const app = setup("configured-test-secret");
  const response = await app.post("?secret=configured-test-secret");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).revalidated, true);
  assert.deepEqual(app.calls[0], ["snapshots"]);
  for (const tag of ["sanity-public", "redirect", "dholera-blogs", "dholera-news"]) {
    assert.ok(app.calls.some(([kind, value]) => kind === "tag" && value === tag));
  }
  assert.ok(app.calls.some(([kind, value]) => kind === "path" && value === "/sitemap.xml"));
});
