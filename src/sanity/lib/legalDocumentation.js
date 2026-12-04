import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getBlogBySlug, getLegalDocumentationBlogs } from "./api";

export const LEGAL_DOCUMENT_PATH = "/dholera-updates/legal-document";

export const getLegalDocumentationPosts = unstable_cache(
  getLegalDocumentationBlogs,
  ["dholera-legal-document-v1"],
  { revalidate: 300, tags: ["dholera-blogs"] },
);

const getCachedArticle = unstable_cache(
  (slug) => getBlogBySlug(slug),
  ["dholera-legal-document-detail-v1"],
  { revalidate: 300, tags: ["dholera-blog-detail"] },
);

// Only articles selected for this collection have a legal document URL.
// React shares this check and article fetch between metadata and rendering.
export const getLegalDocumentationPost = cache(async (slug) => {
  const posts = await getLegalDocumentationPosts();
  if (!posts.some((post) => post.slug.current === slug)) return null;
  return getCachedArticle(slug);
});
