// src/middleware.js
import { NextResponse } from "next/server";
import { createClient } from "@sanity/client";
import { canonicalCasePaths, createRedirectResolver } from "./lib/redirectRoutes.mjs";
import { redirectQuery } from "./lib/redirectQuery.mjs";
import { sanityRetryDelay } from "./lib/sanityAvailability.mjs";

const client = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET,
  apiVersion: "2024-01-01",
  useCdn: true,
  perspective: "published",
  timeout: 5000,
  maxRetries: 0,
});

// ✅ Current site ka naam
const SITE_NAME = process.env.SITE_NAME || "dholera-times";
const applicationRedirects = createRedirectResolver([]);

let redirectCache = null;
let cacheTime = 0;
let redirectRefresh = null;
let retryAfter = 0;
const CACHE_TTL = 60 * 1000;

function refreshRedirects() {
  // Concurrent page requests share one CMS request, including on cold starts.
  if (!redirectRefresh) {
    redirectRefresh = client.fetch(
      redirectQuery,
      { site: SITE_NAME, contentSite: "dholera-times" },
      { perspective: "published" }
    ).then((redirects) => {
      if (!Array.isArray(redirects)) throw new Error("Invalid redirect data");
      redirectCache = createRedirectResolver(redirects);
      cacheTime = Date.now();
      retryAfter = 0;
      return redirectCache;
    }).finally(() => {
      redirectRefresh = null;
    });
  }
  return redirectRefresh;
}

async function fetchRedirects(event) {
  // CMS redirects are optional: a cold quota failure must not block every page.
  if (!redirectCache) {
    if (Date.now() < retryAfter) return applicationRedirects;
    try { return await refreshRedirects(); }
    catch (error) {
      retryAfter = Date.now() + sanityRetryDelay(error);
      console.warn("Could not load CMS redirects; using the application redirects.");
      return applicationRedirects;
    }
  }

  if (Date.now() - cacheTime >= CACHE_TTL && Date.now() >= retryAfter) {
    const refresh = refreshRedirects().catch((error) => {
      // Keep the last successful rules during a CMS outage, with a retry delay.
      retryAfter = Date.now() + sanityRetryDelay(error);
      console.warn("Could not refresh redirects; using the cached rules.");
    });
    // Keep background work alive without adding a CMS round trip to page TTFB.
    event.waitUntil(refresh);
  }
  return redirectCache;
}

export async function middleware(request, event) {
  // A native URL preserves our chosen slash policy when serializing Location.
  const url = new URL(request.url || request.nextUrl.href);
  const hostname = (request.headers.get("host") || "").split(":")[0].toLowerCase();
  const protocol = request.headers.get("x-forwarded-proto")?.split(",")[0].trim().toLowerCase()
    || url.protocol.replace(":", "");

  const publicHost = ["dholeratimes.com", "www.dholeratimes.com"].includes(hostname);
  const normalizeOrigin = publicHost
    && (hostname !== "www.dholeratimes.com" || protocol !== "https");
  // The request URL can contain the private upstream host behind a proxy.
  if (publicHost) {
    url.host = "www.dholeratimes.com";
    url.port = "";
    url.protocol = "https:";
  }

  const pathname = url.pathname;
  url.pathname = pathname.replace(/\/+$/, "") || "/";

  // Assets, metadata and the homepage do not require an editorial lookup.
  if (url.pathname === "/" || url.pathname.startsWith("/_next/")
      || /^\/(?:api|studio)(?:\/|$)/.test(url.pathname)
      || ["/favicon.ico", "/robots.txt", "/sitemap.xml", "/llms.txt"].includes(url.pathname)) {
    if (normalizeOrigin || pathname !== url.pathname) {
      return NextResponse.redirect(url, { status: normalizeOrigin ? 301 : 308 });
    }
    return NextResponse.next();
  }

  // Resolve configuration, CMS and generated legal aliases before returning
  // any Location, so normalization cannot introduce an intermediate URL.
  const resolver = await fetchRedirects(event);
  const match = resolver.getRedirect(`${url.pathname}${url.search}`);

  if (match) {
    const destination = new URL(match.destination, url);
    return NextResponse.redirect(destination, { status: match.statusCode });
  }

  const canonicalPath = canonicalCasePaths.find((path) => path === url.pathname.toLowerCase());
  if (canonicalPath) url.pathname = canonicalPath;
  if (normalizeOrigin || pathname !== url.pathname) {
    return NextResponse.redirect(url, { status: normalizeOrigin ? 301 : 308 });
  }

  return NextResponse.next();
}

export const config = {
  // Origin normalization must also protect API and Studio requests when Nginx
  // forwards HTTP/apex requests to the application. They skip the CMS above.
  matcher: ["/:path*"],
};
