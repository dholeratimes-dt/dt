import { siteRedirectRules } from "./src/lib/redirectRules.mjs";
import { validateRedirectRules } from "./src/lib/redirectRoutes.mjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep production audits separate from an IDE's running development server.
  distDir: process.env.DT_BUILD_DIR || ".next",
  output: "standalone",
  poweredByHeader: false,
  compress: true,
  // Middleware resolves the final path, host and protocol together. Next's
  // automatic slash redirect would otherwise run before that resolution.
  skipTrailingSlashRedirect: true,
  // Deliver the Tailwind styles with the first HTML response, avoiding a
  // render-blocking stylesheet round trip on slow mobile connections.
  experimental: {
    inlineCss: true,
  },
  // Keep titles, descriptions and canonical links in the initial <head> for
  // HTML validators and crawlers that do not execute streamed metadata scripts.
  htmlLimitedBots: /.*/,

  images: {
    // Preserve the existing compression levels, including the default of 75.
    qualities: [50, 60, 65, 68, 70, 72, 75, 90, 95],
    remotePatterns: [
      { protocol: "https", hostname: "cdn.sanity.io" },
    ],
    // Local imports and Sanity assets have content hashes in their URLs.
    minimumCacheTTL: 31536000,
  },
  async redirects() {
    validateRedirectRules(siteRedirectRules);
    // Config redirects run before middleware, splitting config -> CMS chains.
    // The shared resolver now applies these same rules in middleware instead.
    return [];
  },
  async headers() {
    return [{
      source: "/:asset(dtlogo.png|favicon.ico)",
      headers: [{
        key: "Cache-Control",
        value: "public, max-age=86400, stale-while-revalidate=604800",
      }],
    }, {
      source: "/robots.txt",
      headers: [{
        key: "Cache-Control",
        value: "public, max-age=3600, stale-while-revalidate=86400",
      }],
    }];
  },
};

export default nextConfig;
