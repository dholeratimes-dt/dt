import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import { createBlogMetadata } from "../src/app/(main)/dholera-updates/blogs/blogMetadata.js";

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");
const sectionPath = "/dholera-updates/legal-document";
const post = { title: "Legal guide", slug: { current: "legal-guide" } };

function load(file, mocks) {
  const { code } = transformSync(readFileSync(new URL(file, import.meta.url), "utf8"), {
    filename: file,
    jsc: { parser: { syntax: "ecmascript", jsx: true }, target: "es2020" },
    module: { type: "commonjs" },
  });
  const module = { exports: {} };
  vm.runInNewContext(code, {
    module, exports: module.exports,
    require: (name) => mocks[name] || {},
  });
  return module.exports;
}

test("legal URLs only resolve articles in the legal collection", async () => {
  const fetched = [];
  const data = load("../src/sanity/lib/legalDocumentation.js", {
    react: { cache: (fn) => fn },
    "next/cache": { unstable_cache: (fn) => fn },
    "./api": {
      getLegalDocumentationBlogs: async () => [post],
      getBlogBySlug: async (slug) => { fetched.push(slug); return post; },
    },
  });
  assert.equal(await data.getLegalDocumentationPost("ordinary-blog"), null);
  assert.deepEqual(fetched, [], "unrelated articles never reach the detail fetch");
  assert.equal(await data.getLegalDocumentationPost("legal-guide"), post);
  assert.deepEqual(fetched, ["legal-guide"]);
});

function loadRoute(selectedPost) {
  return load("../src/app/(main)/dholera-updates/legal-document/[slug]/page.js", {
    "next/cache": { unstable_cache: (fn) => fn },
    "next/navigation": { notFound() { throw new Error("NEXT_HTTP_ERROR_FALLBACK;404"); } },
    "@/sanity/lib/legalDocumentation": {
      LEGAL_DOCUMENT_PATH: sectionPath,
      getLegalDocumentationPost: async () => selectedPost,
    },
    "../../blogs/blogMetadata": { createBlogMetadata },
  });
}

test("legal article metadata uses its own canonical and social URL", async () => {
  const route = loadRoute(post);
  const metadata = await route.generateMetadata({ params: Promise.resolve({ slug: "legal-guide" }) });
  const url = `https://www.dholeratimes.com${sectionPath}/legal-guide`;
  assert.equal(metadata.alternates.canonical, url);
  assert.equal(metadata.openGraph.url, url);
  assert.equal(metadata.title, post.title);
  assert.equal(createBlogMetadata(post).alternates.canonical,
    "https://www.dholeratimes.com/dholera-updates/blogs/legal-guide");
});

test("unknown legal articles return 404 for both the page and metadata", async () => {
  const route = loadRoute(null);
  for (const params of [Promise.resolve({ slug: "ordinary-blog" }), Promise.resolve({})]) {
    await assert.rejects(route.generateMetadata({ params }), /404/);
    await assert.rejects(route.default({ params }), /404/);
  }
});
