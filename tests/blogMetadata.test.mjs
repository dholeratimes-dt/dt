import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import { contentFallback } from "./helpers/contentFallback.mjs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { resolveBlogDates } from "../src/lib/blogDates.js";
import {
  createBlogMetadata,
  getBlogSeo,
} from "../src/app/(main)/dholera-updates/blogs/blogMetadata.js";

const paragraph = (text, extra = {}) => ({
  _type: "block",
  style: "normal",
  children: [{ _type: "span", text }],
  ...extra,
});

test("authored SEO copy takes priority and preserves meaningful long titles", () => {
  const title = "Dholera Town Planning Zones 2026: TP Areas & Development Phases";
  const description = "Compare Dholera town planning zones and development phases before buying.";
  assert.deepEqual(getBlogSeo({
    title: "Visible article heading",
    metaTitle: `  ${title}  `,
    metaDescription: `\n${description}\n`,
    body: [paragraph("Opening text")],
  }), { title, description });
});

test("blank CMS fields fall back to the article heading and actual paragraphs", () => {
  const post = {
    title: "Dholera Airport: Connectivity and Growth",
    metaTitle: " \n ",
    metaDescription: "<p> </p>",
    body: [
      paragraph("Published On: November 21, 2026"),
      paragraph("Contents", { style: "h2" }),
      paragraph("Skip navigation item", { listItem: "bullet" }),
      paragraph("Dholera Airport connects "),
      paragraph("industries and surrounding communities."),
    ],
  };
  assert.deepEqual(getBlogSeo(post), {
    title: post.title,
    description: "Dholera Airport connects industries and surrounding communities.",
  });
});

test("generated descriptions end at a word boundary within 160 characters", () => {
  const { description } = getBlogSeo({
    title: "Dholera plot buyer checklist",
    body: [paragraph("Check title documents, approvals, road access and utilities before buying a Dholera plot. ".repeat(5))],
  });
  assert.ok(description.length <= 160);
  assert.ok(description.startsWith("Check title documents"));
  assert.match(description, /\u2026$/u);
  assert.ok(!description.endsWith(" b\u2026"));
});

test("sparse articles still receive topic-specific metadata from their slug", () => {
  assert.deepEqual(getBlogSeo({}, "dholera-airport-guide"), {
    title: "dholera airport guide",
    description: "Read dholera airport guide on Dholera Times.",
  });
  const airport = getBlogSeo({ title: "Dholera Airport" });
  const expressway = getBlogSeo({ title: "Ahmedabad-Dholera Expressway" });
  assert.notEqual(airport.title, expressway.title);
  assert.notEqual(airport.description, expressway.description);
});

test("Hindi headings and descriptions retain their language", () => {
  const post = {
    title: "Dholera में Sale Deed क्या है?",
    body: [paragraph("Dholera में Plot खरीदने से पहले Sale Deed और Ownership Details कैसे Verify करें, जानें।")],
  };
  assert.equal(getBlogSeo(post).title, post.title);
  assert.equal(getBlogSeo(post).description, post.body[0].children[0].text);
});

test("canonical and social metadata match the same article's SEO copy", () => {
  const post = {
    title: "Dholera Airport Guide",
    slug: { current: "dholera-airport-guide" },
    metaDescription: "See the airport location and connectivity.",
    keywords: ["Dholera airport"],
    mainImage: { asset: { url: "https://cdn.sanity.io/airport.webp" }, alt: "Dholera Airport" },
  };
  const metadata = createBlogMetadata(post);
  assert.equal(metadata.alternates.canonical, "https://www.dholeratimes.com/dholera-updates/blogs/dholera-airport-guide");
  assert.equal(metadata.openGraph.url, metadata.alternates.canonical);
  assert.equal(metadata.openGraph.type, "article");
  for (const social of [metadata.openGraph, metadata.twitter]) {
    assert.equal(social.title, metadata.title);
    assert.equal(social.description, metadata.description);
    assert.equal(social.images[0].url, post.mainImage.asset.url);
  }
  assert.equal(metadata.twitter.card, "summary_large_image");
  assert.deepEqual(metadata.keywords, post.keywords);
  assert.equal(metadata.robots, "index, follow");
});

test("social previews use the editorial OG image and handle missing images", () => {
  const post = {
    title: "Dholera Plot Guide",
    slug: { current: "plot-guide" },
    ogImage: "https://cdn.sanity.io/social.webp",
    mainImage: { asset: { url: "https://cdn.sanity.io/article.webp" } },
  };
  assert.equal(createBlogMetadata(post).openGraph.images[0].url, post.ogImage);
  const noImage = createBlogMetadata({ title: post.title }, "plot-guide");
  assert.equal(noImage.twitter.card, "summary");
  assert.equal(noImage.openGraph.images, undefined);
});

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");
const { code: routeCode } = transformSync(
  readFileSync(new URL("../src/app/(main)/dholera-updates/blogs/[slug]/page.js", import.meta.url), "utf8"),
  {
    filename: "page.js",
    jsc: { parser: { syntax: "ecmascript", jsx: true }, target: "es2020" },
    module: { type: "commonjs" },
  },
);

function loadMetadataRoute(post, legalPosts = []) {
  const slugs = [];
  const routeModule = { exports: {} };
  vm.runInNewContext(routeCode, {
    module: routeModule,
    exports: routeModule.exports,
    require(name) {
      if (name === "@/lib/contentFallback") return contentFallback;
      if (name === "react") return { cache: (fn) => fn };
      if (name === "next/cache") return { unstable_cache: (fn) => fn };
      if (name === "next/navigation") return {
        notFound() { throw new Error("NEXT_HTTP_ERROR_FALLBACK;404"); },
        permanentRedirect(path) { throw new Error(`NEXT_REDIRECT;replace;${path};308;`); },
      };
      if (name === "@/sanity/lib/legalDocumentation") return {
        LEGAL_DOCUMENT_PATH: "/legal-document",
        getLegalDocumentationPosts: async () => legalPosts,
      };
      if (name === "../blogMetadata") return { createBlogMetadata };
      if (name === "@/sanity/lib/api") return {
        getBlogBySlug: async (slug) => { slugs.push(slug); return post; },
      };
      return {};
    },
  });
  return { ...routeModule.exports, slugs };
}

test("the blog page redirects legal guides once while metadata points to their new canonical", async () => {
  const legalSlugs = [
    "dholera-plot-plan-pass-document-verification",
    "property-card-online-verification",
    "dholera-na-noc-documents-verification",
    "dholera-plot-sale-deed-verification",
    "dholera-plot-document-verification-guide",
    "new-cms-legal-guide",
  ];
  const route = loadMetadataRoute({ title: "Legal guide" },
    legalSlugs.map((slug) => ({ slug: { current: slug } })));
  for (const slug of legalSlugs) {
    const metadata = await route.generateMetadata({ params: Promise.resolve({ slug }) });
    assert.equal(metadata.alternates.canonical, `https://www.dholeratimes.com/legal-document/${slug}`);
    await assert.rejects(route.default({ params: Promise.resolve({ slug }) }), {
      message: `NEXT_REDIRECT;replace;/legal-document/${slug};308;`,
    });
  }
  assert.deepEqual(route.slugs, [], "redirects must not fetch or render a duplicate article");
});

test("the route resolves async params and uses its existing article fetch for SEO", async () => {
  const { generateMetadata, slugs } = loadMetadataRoute({
    title: "Dholera Airport Guide",
    body: [paragraph("Explore the airport location and connectivity.")],
  });
  const metadata = await generateMetadata({ params: Promise.resolve({ slug: "airport-guide" }) });
  assert.deepEqual(slugs, ["airport-guide"]);
  assert.equal(metadata.title, "Dholera Airport Guide");
  assert.equal(metadata.description, "Explore the airport location and connectivity.");
  assert.equal(metadata.alternates.canonical, "https://www.dholeratimes.com/dholera-updates/blogs/airport-guide");
});

test("unknown or missing blog slugs return 404 instead of indexable empty metadata", async () => {
  const { generateMetadata, slugs } = loadMetadataRoute(null);
  await assert.rejects(generateMetadata({ params: Promise.resolve({ slug: "unknown-blog" }) }), /404/);
  await assert.rejects(generateMetadata({ params: Promise.resolve({}) }), /404/);
  assert.deepEqual(slugs, ["unknown-blog"]);
});

test("article social dates retain the editorial dates and existing tags", () => {
  const metadata = createBlogMetadata({
    title: "Dholera Airport Guide",
    createdAt: "2026-01-01T09:00:00Z",
    publishedAt: "2026-11-21T09:00:00Z",
    _updatedAt: "2026-11-26T09:00:00Z",
    tags: ["Dholera", "Airport"],
  }, "airport-guide");
  assert.equal(metadata.openGraph.publishedTime, "2026-01-01T09:00:00.000Z");
  assert.equal(metadata.openGraph.modifiedTime, "2026-11-21T09:00:00.000Z");
  assert.deepEqual(metadata.openGraph.tags, ["Dholera", "Airport"]);
  assert.equal(metadata.twitter.site, "@dholeratimes");
});

test("blog schema matches the SEO description without emitting duplicate head tags", () => {
  const { code } = transformSync(
    readFileSync(new URL("../src/app/(main)/dholera-updates/blogs/SchemaMarkup.jsx", import.meta.url), "utf8"),
    {
      filename: "SchemaMarkup.jsx",
      jsc: {
        parser: { syntax: "ecmascript", jsx: true },
        transform: { react: { runtime: "automatic" } },
        target: "es2020",
      },
      module: { type: "commonjs" },
    },
  );
  const schemaModule = { exports: {} };
  vm.runInNewContext(code, {
    module: schemaModule,
    exports: schemaModule.exports,
    require(name) {
      if (name === "@/lib/blogDates") return { resolveBlogDates };
      if (name === "./blogMetadata") return { getBlogSeo };
      if (name === "@/sanity/lib/image") return {};
      return require(name);
    },
  });
  const post = {
    title: "Dholera Airport Guide",
    slug: { current: "airport-guide" },
    metaDescription: "Check the airport location and connectivity before planning your visit.",
    body: [paragraph("This opening paragraph is different from the editorial description.")],
  };
  const html = renderToStaticMarkup(createElement(schemaModule.exports.default, { post }));
  assert.doesNotMatch(html, /<meta\b/i);
  const schemas = JSON.parse(html.match(/<script[^>]*>([\s\S]*)<\/script>/)[1]);
  const blogSchema = schemas.find(schema => schema["@type"] === "BlogPosting");
  assert.equal(blogSchema.description, createBlogMetadata(post).description);
  assert.equal(blogSchema.headline, post.title);
});
