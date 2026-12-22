import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import { contentFallback } from "./helpers/contentFallback.mjs";
import { createBlogMetadata } from "../src/app/(main)/dholera-updates/blogs/blogMetadata.js";
import { getBlogRecency } from "../src/lib/blogDates.js";

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");
const { parse, evaluate } = require("groq-js");
const sectionPath = "/legal-document";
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
    require: (name) => name === "@/lib/contentFallback" ? contentFallback : mocks[name] || {},
  });
  return module.exports;
}

test("Legal Documents category alone includes published articles in the list and detail query", async () => {
  const legalPost = {
    _id: "legal-guide", _type: "post", site: "dholera-times",
    title: "Legal guide", slug: { current: "legal-guide" },
    author: { _ref: "dt-author" }, categories: [{ _ref: "legal-category" }],
    isLegalDocumentation: false,
    body: [{ _type: "block", children: [{ _type: "span", text: "Full legal guide" }], markDefs: [] }],
  };
  const dataset = [
    { _id: "legal-category", _type: "category", title: "Legal Documents" },
    { _id: "blog-category", _type: "category", title: "Blog" },
    { _id: "dt-author", _type: "author", name: "Dholera Times" },
    legalPost,
    { ...legalPost, _id: "drafts.legal-guide" },
    { ...legalPost, _id: "versions.release.legal-guide" },
    { ...legalPost, _id: "other-site", site: "bookmyassets" },
    { ...legalPost, _id: "missing-slug", slug: null },
    { ...legalPost, _id: "ordinary-blog", slug: { current: "ordinary-blog" },
      categories: [{ _ref: "blog-category" }], isLegalDocumentation: true },
    { ...legalPost, _id: "legacy-guide", categories: [{ _ref: "blog-category" }],
      slug: { current: "dholera-plot-plan-pass-document-verification" } },
  ];
  const calls = [];
  const api = load("../src/sanity/lib/api.js", {
    "../../lib/contentLinks": { resolvePostLinks: async (value) => value },
    "../../lib/blogDates": { getBlogRecency },
    "./postIndex": { hasPublishedPost: async () => true },
    "./publicClient": { client: { async fetch(query, params, options) {
      calls.push({ options });
      const result = await evaluate(parse(query), { dataset, params });
      return result.get();
    } } },
  });
  const posts = await api.getLegalDocumentationBlogs();
  assert.equal(posts.length, 1);
  assert.equal(posts[0].slug.current, "legal-guide");
  const detail = await api.getPostBySlug("legal-guide", "Legal Documents");
  assert.equal(detail.title, legalPost.title);
  assert.deepEqual(detail.body, legalPost.body);
  assert.equal(await api.getPostBySlug("ordinary-blog", "Legal Documents"), null);
  for (const { options } of calls) {
    assert.equal(options.next.revalidate, 3600);
    assert.equal(options.useCdn, true);
    assert.equal(options.perspective, "published");
  }
});

test("legal URLs only resolve articles in the legal collection", async () => {
  const fetched = [];
  const data = load("../src/sanity/lib/legalDocumentation.js", {
    react: { cache: (fn) => fn },
    "next/cache": { unstable_cache: (fn) => fn },
    "./api": {
      getLegalDocumentationBlogs: async () => [post],
      getPostBySlug: async (slug, category) => { fetched.push({ slug, category }); return post; },
    },
  });
  assert.equal(await data.getLegalDocumentationPost("ordinary-blog"), null);
  assert.deepEqual(fetched, [], "unrelated articles never reach the detail fetch");
  assert.equal(await data.getLegalDocumentationPost("legal-guide"), post);
  assert.deepEqual(fetched, [{ slug: "legal-guide", category: "Legal Documents" }]);
  assert.equal(data.LEGAL_DOCUMENT_PATH, sectionPath);
});

function loadRoute(selectedPost) {
  return load("../src/app/(main)/legal-document/[slug]/page.js", {
    "next/cache": { unstable_cache: (fn) => fn },
    "next/navigation": { notFound() { throw new Error("NEXT_HTTP_ERROR_FALLBACK;404"); } },
    "@/sanity/lib/legalDocumentation": {
      LEGAL_DOCUMENT_PATH: sectionPath,
      getLegalDocumentationPost: async () => selectedPost,
    },
    "../../dholera-updates/blogs/blogMetadata": { createBlogMetadata },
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
