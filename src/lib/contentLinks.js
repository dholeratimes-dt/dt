import { getRedirects } from "./sanity.redirects";
import { createRedirectResolver } from "./redirectRoutes.mjs";

function mapBodyLinks(value, resolveHref) {
  if (Array.isArray(value)) return value.map((entry) => mapBodyLinks(entry, resolveHref));
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [
    key,
    ["href", "url"].includes(key) && typeof entry === "string"
      ? resolveHref(entry) : mapBodyLinks(entry, resolveHref),
  ]));
}

// Resolve links before rendering so initial HTML, mobile cards and Portable
// Text all link to the same final URL that middleware would serve.
export async function resolvePostLinks(value, basePath) {
  if (!value) return value;
  let redirects = [];
  try {
    redirects = await getRedirects();
  } catch {
    console.warn("Could not load CMS links; using the application redirects.");
  }
  const { resolveHref } = createRedirectResolver(redirects);
  const mapPost = (post) => {
    const path = typeof basePath === "function" ? basePath(post) : basePath;
    return {
      ...post,
      ...(path && post.slug?.current ? { href: resolveHref(`${path}/${post.slug.current}`) } : {}),
      ...(post.body ? { body: mapBodyLinks(post.body, resolveHref) } : {}),
    };
  };
  return Array.isArray(value) ? value.map(mapPost) : mapPost(value);
}
