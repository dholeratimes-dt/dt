import { isContentUnavailable } from "@/lib/sanityAvailability.mjs";
import { withContentFallback, withMetadataFallback } from "@/lib/contentFallback";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { getBlogBySlug } from "@/sanity/lib/api";
import { getBlogRecommendations, getNewsRecommendations } from "@/sanity/lib/recommendations";
import {
  LEGAL_DOCUMENT_PATH,
  getLegalDocumentationPosts,
} from "@/sanity/lib/legalDocumentation";
import { createBlogMetadata } from "../blogMetadata";
import BlogArticle from "../../../components/blog/BlogArticle";

const SITE = "dholera-times";
const BLOGS_PATH = "/dholera-updates/blogs";

export const revalidate = 3600;

// Cache each article's HTML on its first visit and revalidate it in the
// background, instead of rendering the same published content on every request.
export function generateStaticParams() {
  return [];
}

/* CACHED PUBLIC CONTENT*/

const getCachedBlogBySlug = unstable_cache(
  async (slug) => getBlogBySlug(slug, SITE),
  ["dholera-blog-detail-v2"],
  {
    revalidate: 3600,
    tags: ["dholera-blog-detail"],
  },
);

const getBlogPost = cache((slug) => getCachedBlogBySlug(slug));

// Legal guides have one public article URL, using the same collection as
// the legal document listing and detail route (from the Legal Documents category).
const getLegalDocumentPath = cache(async (slug) => {
  const posts = await getLegalDocumentationPosts();
  return posts.some((post) => post.slug.current === slug)
    ? `${LEGAL_DOCUMENT_PATH}/${encodeURIComponent(slug)}`
    : null;
});

/* ARTICLE METADATA*/

async function generatePageMetadata({ params }) {
  const { slug } = await params;
  if (!slug) notFound();

  const legalPath = await getLegalDocumentPath(slug);
  // The page handles redirects; metadata supplies the final canonical URL.
  if (legalPath) {
    return { alternates: { canonical: `https://www.dholeratimes.com${legalPath}` } };
  }

  const post = await getBlogPost(slug);
  if (!post) notFound();

  return createBlogMetadata(post, slug);
}

/* BLOG DETAIL PAGE*/

async function BlogDetail({ params }) {
  const { slug } = await params;

  if (!slug) notFound();

  // Keep redirects outside the loading-error handler so Next.js can send 308.
  const legalPath = await getLegalDocumentPath(slug);
  if (legalPath) permanentRedirect(legalPath);

  let post;
  let trendingBlogs = [];
  let relatedBlogs = [];

  try {
    const start = performance.now();

    const results = await Promise.allSettled([
      getBlogPost(slug),
      getBlogRecommendations(slug),
      getNewsRecommendations(slug, 3),
    ]);

    if (results[0].status === "rejected") {
      throw results[0].reason;
    }

    post = results[0].value;

    trendingBlogs =
      results[1].status === "fulfilled" &&
      Array.isArray(results[1].value)
        ? results[1].value
        : [];

    relatedBlogs =
      results[2].status === "fulfilled" &&
      Array.isArray(results[2].value)
        ? results[2].value
        : [];

    if (process.env.NODE_ENV === "development") {
      console.log(
        `[BlogDetail] Data loaded in ${(performance.now() - start).toFixed(0)}ms`,
      );
    }
  } catch (error) {
    if (isContentUnavailable(error)) throw error;
    console.error("Error loading blog post:", slug, error);

    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <h1 className="mb-2 text-2xl font-bold">
            Error loading blog post
          </h1>

          <p className="text-gray-600">Please try again later</p>

          <Link prefetch={false}
            href={BLOGS_PATH}
            className="mt-4 inline-block text-[#C69C21] hover:text-[#FDB913]"
          >
            ← Back to Blogs
          </Link>
        </div>
      </div>
    );
  }

  if (!post) notFound();

  return (
    <BlogArticle
      post={post}
      slug={slug}
      trendingBlogs={trendingBlogs}
      relatedBlogs={relatedBlogs}
    />
  );
}

export const generateMetadata = withMetadataFallback(generatePageMetadata);

export default withContentFallback(BlogDetail);
