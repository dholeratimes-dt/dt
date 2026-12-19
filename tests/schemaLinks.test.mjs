import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { resolveBlogDates } from "../src/lib/blogDates.js";
import { getBlogSeo } from "../src/app/(main)/dholera-updates/blogs/blogMetadata.js";

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");
const base = "https://www.dholeratimes.com";

for (const [section, relatedPath] of [["blogs", "latest-updates"], ["latest-updates", "blogs"]]) {
  test(`${section} structured data uses the related article's final URL and correct section`, () => {
    const { code } = transformSync(readFileSync(new URL(`../src/app/(main)/dholera-updates/${section}/SchemaMarkup.jsx`, import.meta.url), "utf8"), {
      filename: "SchemaMarkup.jsx",
      jsc: { parser: { syntax: "ecmascript", jsx: true }, transform: { react: { runtime: "automatic" } }, target: "es2020" },
      module: { type: "commonjs" },
    });
    const module = { exports: {} };
    vm.runInNewContext(code, {
      module, exports: module.exports, URL,
      require(name) {
        if (name === "@/lib/blogDates") return { resolveBlogDates };
        if (name === "./blogMetadata") return { getBlogSeo };
        if (name === "@/sanity/lib/image") return {};
        return require(name);
      },
    });
    const html = renderToStaticMarkup(createElement(module.exports.default, {
      post: { title: "Main article", slug: { current: "main-article" } },
      relatedBlog: [
        { title: "Moved article", slug: { current: "old-slug" }, href: "/legal-document/current-guide?ref=related" },
        { title: "Related article", slug: { current: "related-article" } },
      ],
    }));
    const schemas = JSON.parse(html.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]);
    const items = schemas.find((schema) => schema["@type"] === "Blogs").itemListElement;
    assert.equal(items[0].item.url, `${base}/legal-document/current-guide?ref=related`);
    assert.equal(items[1].item.url, `${base}/dholera-updates/${relatedPath}/related-article`);
  });
}
