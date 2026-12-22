import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { ContentUnavailableError, isSanityUnavailable, sanityRetryDelay } from "./sanityAvailability.mjs";

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableValue(value[key])]));
  }
  return value;
}

// Only successful published query results belong here. Failures must never be
// converted to []/null and persisted, or a quota error can masquerade as a 404.
export function createContentCache({
  fetcher,
  namespace,
  directory = resolve(process.env.SANITY_CACHE_DIR || ".cache/sanity"),
  maxStaleMs = 30 * 24 * 60 * 60 * 1000,
  now = Date.now,
  logger = console,
}) {
  const pending = new Map();
  // A small memory fallback still works if the disk is read-only or full.
  const memory = new Map();
  let retryAt = 0;
  let invalidatedAt = 0;
  let storageWarning = false;
  let invalidationQueue = Promise.resolve();
  let processedEvents = new Map();
  const invalidationFile = join(directory, "invalidated.json");

  function warnStorage() {
    if (!storageWarning) logger.warn("Sanity fallback cache storage is unavailable; using memory for this process.");
    storageWarning = true;
  }

  async function readJson(file) {
    try { return JSON.parse(await readFile(file, "utf8")); }
    catch (error) {
      if (error.code !== "ENOENT") warnStorage();
      return null;
    }
  }

  async function save(file, value) {
    const temporary = `${file}.${randomUUID()}.tmp`;
    try {
      await mkdir(directory, { recursive: true });
      await writeFile(temporary, JSON.stringify(value), { mode: 0o600 });
      await rename(temporary, file);
    } catch {
      warnStorage();
    } finally {
      await unlink(temporary).catch(() => {});
    }
  }

  function remember(key, entry) {
    memory.delete(key);
    memory.set(key, entry);
    if (memory.size > 200) memory.delete(memory.keys().next().value);
  }

  async function fetchContent(query, params = {}, { ttlMs = 300000 } = {}) {
    const key = createHash("sha256").update(JSON.stringify(stableValue({ namespace, query, params }))).digest("hex");
    // Metadata and rendering, and simultaneous visitors, share one request.
    if (pending.has(key)) return pending.get(key);
    const work = (async () => {
      const file = join(directory, `${key}.json`);
      const disk = await readJson(file);
      const resident = memory.get(key);
      const stored = resident && (!disk || resident.savedAt >= disk.savedAt) ? resident : disk;
      const entry = stored?.version === 1 && Number.isFinite(stored.savedAt)
        && Object.hasOwn(stored, "data") ? stored : null;
      const invalidation = await readJson(invalidationFile);
      const age = entry ? now() - entry.savedAt : Infinity;
      if (entry && age >= 0 && age < ttlMs && entry.savedAt > Math.max(invalidation?.at || 0, invalidatedAt)) {
        return structuredClone(entry.data);
      }

      // Do not extend cached misses across an outage: a newly published URL
      // must get a temporary message, rather than an old "not found" result.
      const stale = entry && entry.data !== null && age >= 0 && age <= maxStaleMs;
      if (now() < retryAt) {
        if (stale) return structuredClone(entry.data);
        throw new ContentUnavailableError();
      }

      try {
        // Stable, query-specific tags identify our actual outbound requests
        // in Sanity logs without sending article slugs or other parameters.
        const startedAt = now();
        const data = await fetcher(query, params, { tag: `query-${key.slice(0, 16)}` });
        if (data === undefined) throw new Error("Invalid Sanity query response");
        // A publish webhook during the request must still expire its result.
        const updated = { version: 1, savedAt: startedAt, data };
        remember(key, updated);
        await save(file, updated);
        return structuredClone(data);
      } catch (error) {
        if (!isSanityUnavailable(error)) throw error;
        // One project's quota failure also suppresses different queries.
        if (now() >= retryAt) logger.warn("Sanity is unavailable; serving saved content where available and pausing CMS requests.");
        retryAt = Math.max(retryAt, now() + sanityRetryDelay(error));
        if (stale) return structuredClone(entry.data);
        throw new ContentUnavailableError();
      }
    })();
    pending.set(key, work);
    try { return await work; }
    finally { pending.delete(key); }
  }

  return {
    fetch: fetchContent,
    // Expire freshness only. Keep last-good data for outages after a webhook.
    invalidate({ eventId } = {}, onInvalidate = () => {}) {
      // Serialize deliveries in this process. Persist completed delivery keys
      // so retries after a restart do not expire freshly refetched content.
      const work = invalidationQueue.then(async () => {
        const disk = await readJson(invalidationFile);
        const timestamp = now();
        const events = new Map([
          ...(Array.isArray(disk?.events) ? disk.events : []),
          ...processedEvents,
        ].filter(entry => Array.isArray(entry) && typeof entry[0] === "string"
          && Number.isFinite(entry[1]) && timestamp - entry[1] >= 0
          && timestamp - entry[1] < 24 * 60 * 60 * 1000));
        const eventKey = typeof eventId === "string" && eventId
          ? createHash("sha256").update(JSON.stringify(stableValue({ namespace, eventId }))).digest("hex")
          : null;
        if (eventKey && events.has(eventKey)) return false;

        invalidatedAt = Math.max(timestamp, disk?.at || 0, invalidatedAt);
        await save(invalidationFile, { at: invalidatedAt, events: [...events] });
        // A failed Next tag/path invalidation must remain retryable. Record
        // completion only after every invalidation succeeds.
        await onInvalidate();
        if (eventKey) {
          events.set(eventKey, timestamp);
          processedEvents = new Map([...events].slice(-1024));
          await save(invalidationFile, { at: invalidatedAt, events: [...processedEvents] });
        }
        return true;
      });
      invalidationQueue = work.catch(() => {});
      return work;
    },
  };
}
