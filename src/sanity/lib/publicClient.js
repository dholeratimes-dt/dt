import "server-only";
import { unstable_cache } from "next/cache";
import { client as sanityClient } from "./client";
import { createContentCache } from "../../lib/sanityContentCache.mjs";

// Public reads use the CDN, have a bounded wait, and never query drafts.
// Studio, image URLs and authenticated editing keep their original client.
const publishedClient = sanityClient.withConfig({
  useCdn: true,
  perspective: "published",
  timeout: 5000,
  maxRetries: 0,
});
const { projectId, dataset, apiVersion } = publishedClient.config();
const configuredMaxStale = Number(process.env.SANITY_CACHE_MAX_STALE_SECONDS);
const cache = createContentCache({
  namespace: { projectId, dataset, apiVersion, perspective: "published" },
  fetcher: (query, params) => publishedClient.fetch(query, params, { cache: "no-store" }),
  ...(Number.isFinite(configuredMaxStale) && configuredMaxStale > 0
    ? { maxStaleMs: configuredMaxStale * 1000 } : {}),
});

export const client = {
  fetch(query, params, options = {}) {
    const revalidate = options.next?.revalidate;
    const ttl = typeof revalidate === "number" && revalidate > 0 ? revalidate : 300;
    // Keep public pages eligible for ISR. The uncached transport runs inside
    // Next's data cache; the disk snapshot also survives deletion of .next.
    return unstable_cache(
      (groq, variables) => cache.fetch(groq, variables, { ttlMs: ttl * 1000 }),
      ["sanity-public-v1", projectId, dataset, apiVersion, String(ttl)],
      { revalidate: ttl, tags: ["sanity-public", ...(options.next?.tags || [])] },
    )(query, params || {});
  },
};

export const invalidateContentCache = () => cache.invalidate();
