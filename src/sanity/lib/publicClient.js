import "server-only";
import { unstable_cache } from "next/cache";
import { contentCache as cache, publishedClient } from "./publishedContent";
const { projectId, dataset, apiVersion } = publishedClient.config();

export const client = {
  fetch(query, params, options = {}) {
    const revalidate = options.next?.revalidate;
    const ttl = typeof revalidate === "number" && revalidate > 0 ? revalidate : 3600;
    // Keep public pages eligible for ISR. The uncached transport runs inside
    // Next's data cache; the disk snapshot also survives deletion of .next.
    return unstable_cache(
      (groq, variables) => cache.fetch(groq, variables, { ttlMs: ttl * 1000 }),
      ["sanity-public-v2", projectId, dataset, apiVersion, String(ttl)],
      { revalidate: ttl, tags: ["sanity-public", ...(options.next?.tags || [])] },
    )(query, params || {});
  },
};

export const invalidateContentCache = (options, onInvalidate) => cache.invalidate(options, onInvalidate);
