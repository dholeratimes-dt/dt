import { siteRedirectRules } from "./src/lib/redirectRules.mjs";
import { validateRedirectRules } from "./src/lib/redirectRoutes.mjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep production audits separate from an IDE's running development server.
  distDir: process.env.DT_BUILD_DIR || ".next",
  output: "standalone",
  poweredByHeader: false,
  compress: true,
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
    return siteRedirectRules;
  },
};

export default nextConfig;
