import { client } from "./publicClient";
import { isContentUnavailable } from "../../lib/sanityAvailability.mjs";

// One shared catalog replaces separate discovery queries and prevents random
// crawler slugs from creating one outbound detail query apiece.
export function getPublishedPostIndex() {
  return client.fetch(`*[
    _type == "post" && site == "dholera-times"
    && defined(slug.current)
    && slug.current != "" && slug.current != "#"
    && !(_id in path("drafts.**")) && !(_id in path("versions.**"))
    && count(categories[]->title[@ in ["Blog", "News", "project-Info", "Legal Documents"]]) > 0
  ] | order(_updatedAt desc) {
    "slug": slug.current, "categories": categories[]->title,
    "authorName": author->name,
    createdAt, publishedAt, _createdAt, _updatedAt,
    "noIndex": coalesce(seo.noIndex, noIndex, false)
  }`, {}, { next: { revalidate: 3600, tags: ["sanity-post-index"] } });
}

export async function hasPublishedPost(slug, category) {
  try {
    return (await getPublishedPostIndex()).some(post =>
      post.slug === slug && post.categories.includes(category));
  } catch (error) {
    // An older article snapshot may exist even when the catalog is uncached.
    if (isContentUnavailable(error)) return true;
    throw error;
  }
}
