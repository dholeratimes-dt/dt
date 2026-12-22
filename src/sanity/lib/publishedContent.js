import "server-only";
import { createClient } from "@sanity/client";
import { apiVersion, dataset, projectId } from "../env";
import { createContentCache } from "../../lib/sanityContentCache.mjs";

// Public pages and Node middleware share anonymous, published CDN reads and
// the same durable snapshots. Editing/preview clients retain their own tokens.
export const publishedClient = createClient({
  projectId, dataset, apiVersion,
  useCdn: true,
  perspective: "published",
  timeout: 5000,
  maxRetries: 0,
  requestTagPrefix: "dholera-times.public",
});
const configuredMaxStale = Number(process.env.SANITY_CACHE_MAX_STALE_SECONDS);
export const contentCache = createContentCache({
  namespace: { projectId, dataset, apiVersion, perspective: "published" },
  fetcher: (query, params, { tag }) => publishedClient.fetch(query, params, {
    cache: "no-store", tag,
  }),
  ...(Number.isFinite(configuredMaxStale) && configuredMaxStale > 0
    ? { maxStaleMs: configuredMaxStale * 1000 } : {}),
});
