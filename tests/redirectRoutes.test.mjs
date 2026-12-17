import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import config from "../next.config.mjs";
import { siteRedirectRules } from "../src/lib/redirectRules.mjs";
import { canonicalCasePaths, createRedirectResolver, resolveInternalHref, validateRedirectRules } from "../src/lib/redirectRoutes.mjs";

const require = createRequire(import.meta.url);
const { getPathMatch } = require("next/dist/shared/lib/router/utils/path-match");
const { prepareDestination } = require("next/dist/shared/lib/router/utils/prepare-destination");
const rules = siteRedirectRules;
test("path and slash redirects are deferred to the shared middleware resolver", async () => {
  assert.deepEqual(await config.redirects(), []);
  assert.equal(config.skipTrailingSlashRedirect, true);
});
function nextRedirect(path) {
  for (const rule of rules) {
    const params = getPathMatch(rule.source, { removeUnnamedParams: true })(path);
    if (params) return prepareDestination({ destination: rule.destination, params, query: {}, appendParamsToQuery: true }).parsedDestination.pathname;
  }
}
const rule = (source, destination, permanent = true) => ({ source, destination, permanent });

test("case-only aliases are absent from Next's case-insensitive redirect table", () => {
  for (const path of canonicalCasePaths) {
    assert.equal(nextRedirect(path), undefined);
    assert.equal(nextRedirect(path.toUpperCase()), undefined);
    assert.equal(resolveInternalHref(`${path.toUpperCase()}/?utm_source=legacy#details`), `${path}?utm_source=legacy#details`);
  }
});

test("property guide links and redirect chains use the lowercase slug without an extra hop", () => {
  const canonical = "/dholera-updates/blogs/dholera-sir-property-guide-buy-plot-in-dholera";
  const legacy = canonical.replace("dholera-sir-property", "dholera-SIR-property");
  const resolver = createRedirectResolver([
    rule("/old-property-guide", "/property-guide-alias"),
    rule("/property-guide-alias", `https://www.dholeratimes.com${legacy}`),
    rule(legacy, canonical),
  ]);
  assert.equal(resolver.resolveHref(`${legacy}?utm_source=blog#prices`), `${canonical}?utm_source=blog#prices`);
  assert.deepEqual(resolver.getRedirect("/old-property-guide?utm_source=blog#prices"), {
    destination: `${canonical}?utm_source=blog#prices`, statusCode: 301,
  });
  assert.equal(resolver.getRedirect(canonical), undefined);
  assert.equal(resolver.resolveHref(canonical), canonical);
});

test("every application alias reaches its final path in one hop using the real Next.js matcher", () => {
  const sources = rules.flatMap(({ source }) => source.includes(":")
    ? [source.replace(/\/:\w+\*$/, ""), source.replace(/:\w+\*$/, "saved-article")]
    : [source, source.toUpperCase()]);
  for (const source of sources) {
    const destination = nextRedirect(source);
    assert.ok(destination, source);
    assert.equal(nextRedirect(destination), undefined, `${source} -> ${destination}`);
    assert.equal(resolveInternalHref(source), destination, source);
  }
});

test("configuration validation rejects case-only aliases, multi-page cycles and duplicate sources", () => {
  assert.throws(() => validateRedirectRules([rule("/Page", "/page")]), /loop/);
  assert.throws(() => validateRedirectRules([rule("/a", "/b"), rule("/b", "/a")]), /loop/);
  assert.throws(() => validateRedirectRules([rule("/a", "/b"), rule("/A", "/c")]), /Duplicate/);
  assert.throws(() => validateRedirectRules([rule("/a/:path*", "/a/b/:path*")]), /loop/);
});

test("CMS cycles are disabled while inbound aliases and unrelated redirects remain usable", () => {
  for (const cycle of [
    [rule("/a", "/b"), rule("/b", "/a")],
    [rule("/a", "/b"), rule("/b", "/c"), rule("/c", "/a")],
    [rule("/a", "https://dholeratimes.com/A/")],
  ]) {
    const resolver = createRedirectResolver([...cycle, rule("/inbound", "/a"), rule("/old", "/new")]);
    for (const { source } of cycle) assert.equal(resolver.getRedirect(source), undefined, source);
    assert.equal(resolver.getRedirect("/inbound").destination, "/a");
    assert.equal(resolver.getRedirect("/old").destination, "/new");
  }
});

test("cycles spanning configuration, CMS and page-level legal aliases cannot redirect back", () => {
  const legal = { source: "/dholera-updates/blogs/legal-guide", destination: "/legal-document/legal-guide", statusCode: 308 };
  const resolver = createRedirectResolver([
    rule("/contact/inquiry", "/projects/maple"),
    rule("/legal-document/legal-guide", legal.source),
    rule(legal.source, "/wrong-editorial-target"),
    legal,
  ]);
  assert.equal(resolver.getRedirect("/contact/inquiry"), undefined);
  assert.equal(resolver.getRedirect("/projects/maple").destination, "/contact/inquiry");
  assert.equal(resolver.getRedirect(legal.destination), undefined);
  assert.equal(resolver.getRedirect(legal.source).destination, legal.destination);
});

test("chains collapse once, preserve query strings and anchors, and retain temporary status", () => {
  const { getRedirect, resolveHref } = createRedirectResolver([
    rule("/old", "/middle?lang=hi"), rule("/middle", "/new", false),
    rule("/invalid", "javascript:alert(1)"),
  ]);
  assert.deepEqual(getRedirect("/old?utm_source=blog&lang=en#details"), {
    destination: "/new?utm_source=blog&lang=hi#details", statusCode: 302,
  });
  assert.equal(resolveHref("http://dholeratimes.com/old?utm_source=blog#details"), "/new?utm_source=blog&lang=hi#details");
  assert.equal(getRedirect("/invalid"), undefined);
  assert.equal(resolveHref("https://example.com/old"), "https://example.com/old");
});
