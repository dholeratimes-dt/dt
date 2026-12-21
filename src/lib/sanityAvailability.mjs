export function isSanityUnavailable(error) {
  const status = Number(error?.statusCode || error?.response?.statusCode || error?.status);
  return status === 402 || status === 429 || status >= 500
    || /plan_limit_reached|quota limit reached|network|fetch failed|timed? ?out|ECONN|ENOTFOUND|EAI_AGAIN|ETIMEDOUT/i.test(error?.message || "")
    || ["AbortError", "TimeoutError"].includes(error?.name);
}

export function sanityRetryDelay(error) {
  return Number(error?.statusCode || error?.response?.statusCode || error?.status) === 402
    || /plan_limit_reached|quota limit reached/i.test(error?.message || "")
    ? 15 * 60 * 1000 : 30 * 1000;
}

export class ContentUnavailableError extends Error {
  constructor() {
    super("Content is temporarily unavailable. Please try again later.");
    this.name = "ContentUnavailableError";
  }
}

export const isContentUnavailable = (error) => error?.name === "ContentUnavailableError";
