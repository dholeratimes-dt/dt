import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import * as availability from "../src/lib/sanityAvailability.mjs";
import { contentFallback, loadComponent } from "./helpers/contentFallback.mjs";

const routes = [
  ["dholera-updates/blogs/page.js", false],
  ["dholera-updates/blogs/[slug]/page.js", true],
  ["dholera-updates/latest-updates/New.jsx", false],
  ["dholera-updates/latest-updates/[slug]/page.js", true],
  ["legal-document/page.js", false],
  ["legal-document/[slug]/page.js", true],
  ["dholera-sir/[slug]/page.js", true],
  ["components/Latest-updates.jsx", false],
];

for (const [file, metadata] of routes) {
  test(`${file} renders a helpful temporary message when CMS content is uncached`, async () => {
    const fail = async () => { throw new availability.ContentUnavailableError(); };
    const emptyComponent = () => null;
    const route = loadComponent(`../../src/app/(main)/${file}`, new Proxy({
      "@/lib/contentFallback": contentFallback,
      "@/lib/sanityAvailability.mjs": availability,
      react: { cache: fn => fn },
      "next/cache": { unstable_cache: fn => fn },
      "@/sanity/lib/api": new Proxy({}, { get: () => fail }),
      "@/sanity/lib/legalDocumentation": {
        getLegalDocumentationPosts: fail, getLegalDocumentationPost: fail,
        LEGAL_DOCUMENT_PATH: "/legal-document",
      },
      "@/sanity/lib/projectInfo": { getProjectCards: fail },
      "@/sanity/lib/recommendations": { getBlogRecommendations: fail, getNewsRecommendations: fail },
      "@/lib/homeUpdates": { getHomeUpdates: fail },
      "react/jsx-runtime": await import("react/jsx-runtime"),
    }, { get: (mocks, name) => mocks[name] || new Proxy(emptyComponent, { get: () => emptyComponent }) }));
    const props = { params: Promise.resolve({ slug: "test-article" }) };
    const html = renderToStaticMarkup(await route.default(props));
    assert.match(html, /Content temporarily unavailable/);
    assert.match(html, /href="\/"/);
    assert.match(html, /href="\/contact\/inquiry"/);
    assert.doesNotMatch(html, /plan_limit_reached|quota|402|API Requests/);
    if (file.startsWith("components/")) {
      assert.doesNotMatch(html, /noindex/);
    } else {
      assert.match(html, /noindex/);
    }
    if (metadata) {
      const meta = await route.generateMetadata(props);
      assert.equal(meta.robots.index, false);
      assert.match(meta.title, /temporarily unavailable/);
    }
  });
}

test("fallbacks preserve Next.js redirects, genuine 404s, and programming errors", async () => {
  for (const message of ["NEXT_REDIRECT;308", "NEXT_HTTP_ERROR_FALLBACK;404", "programming error"]) {
    const error = new Error(message);
    const fail = async () => { throw error; };
    await assert.rejects(contentFallback.withContentFallback(fail)({}), error);
    await assert.rejects(contentFallback.withMetadataFallback(fail)({}), error);
  }
});
