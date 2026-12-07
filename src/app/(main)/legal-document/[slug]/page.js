import { unstable_cache } from "next/cache";
import { notFound } from "next/navigation";
import { getNews } from "@/sanity/lib/api";
import {
  LEGAL_DOCUMENT_PATH,
  getLegalDocumentationPost,
  getLegalDocumentationPosts,
} from "@/sanity/lib/legalDocumentation";
import BlogArticle from "../../components/blog/BlogArticle";
import { createBlogMetadata } from "../../dholera-updates/blogs/blogMetadata";

export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

const getRelatedNews = unstable_cache(
  (slug) => getNews(slug, 3),
  ["dholera-legal-document-related-news-v1"],
  { revalidate: 300, tags: ["dholera-news"] },
);

export async function generateMetadata({ params }) {
  const { slug } = await params;
  if (!slug) notFound();
  const post = await getLegalDocumentationPost(slug);
  if (!post) notFound();

  return createBlogMetadata(
    post,
    slug,
    `https://www.dholeratimes.com${LEGAL_DOCUMENT_PATH}`,
  );
}

export default async function LegalDocumentDetail({ params }) {
  const { slug } = await params;
  if (!slug) notFound();
  const post = await getLegalDocumentationPost(slug);
  if (!post) notFound();

  const [posts, relatedNews] = await Promise.all([
    getLegalDocumentationPosts(),
    getRelatedNews(slug).catch(() => []),
  ]);

  return (
    <BlogArticle
      post={post}
      slug={slug}
      trendingBlogs={posts}
      relatedBlogs={relatedNews}
      sectionPath={LEGAL_DOCUMENT_PATH}
      sectionTitle="Legal Document"
    />
  );
}
