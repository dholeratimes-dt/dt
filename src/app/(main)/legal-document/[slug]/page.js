import { withContentFallback, withMetadataFallback } from "@/lib/contentFallback";
import { notFound } from "next/navigation";
import { getNewsRecommendations } from "@/sanity/lib/recommendations";
import {
  LEGAL_DOCUMENT_PATH,
  getLegalDocumentationPost,
  getLegalDocumentationPosts,
} from "@/sanity/lib/legalDocumentation";
import BlogArticle from "../../components/blog/BlogArticle";
import { createBlogMetadata } from "../../dholera-updates/blogs/blogMetadata";

export const revalidate = 3600;

export function generateStaticParams() {
  return [];
}

async function generatePageMetadata({ params }) {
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

async function LegalDocumentDetail({ params }) {
  const { slug } = await params;
  if (!slug) notFound();
  const post = await getLegalDocumentationPost(slug);
  if (!post) notFound();

  const [posts, relatedNews] = await Promise.all([
    getLegalDocumentationPosts(),
    getNewsRecommendations(slug, 3).catch(() => []),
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

export const generateMetadata = withMetadataFallback(generatePageMetadata);

export default withContentFallback(LegalDocumentDetail);
