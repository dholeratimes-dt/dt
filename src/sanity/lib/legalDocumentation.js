import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getPostBySlug, getLegalDocumentationBlogs } from "./api";

export const LEGAL_DOCUMENT_PATH = "/legal-document";

export const getLegalDocumentationPosts = unstable_cache(
  getLegalDocumentationBlogs,
  ["dholera-legal-document-category-v2"],
  { revalidate: 3600, tags: ["dholera-blogs"] },
);

const getCachedArticle = unstable_cache(
  (slug) => getPostBySlug(slug, "Legal Documents"),
  ["dholera-legal-document-detail-v2"],
  { revalidate: 3600, tags: ["dholera-blog-detail"] },
);

// Only articles selected for this collection have a legal document URL.
// React shares this check and article fetch between metadata and rendering.
export const getLegalDocumentationPost = cache(async (slug) => {
  const posts = await getLegalDocumentationPosts();
  if (!posts.some((post) => post.slug.current === slug)) return null;
  return getCachedArticle(slug);
});
