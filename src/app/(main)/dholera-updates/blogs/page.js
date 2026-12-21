import { isContentUnavailable } from "@/lib/sanityAvailability.mjs";
import { withContentFallback } from "@/lib/contentFallback";
import { getblogs } from "@/sanity/lib/api";
import { unstable_cache } from "next/cache";
import { getBlogRecency } from "@/lib/blogDates";
import {
  LEGAL_DOCUMENT_PATH,
  getLegalDocumentationPosts,
} from "@/sanity/lib/legalDocumentation";
import BlogHero from "../../components/blog/BlogHero";

import BlogCard from "./BlogCard";
import BlogGrid from "./MobileBlog";
import TrendingBlogItem from "./TrendingBlog";
import LeadForm from "../../dholera-sir/LeadForm";

/* SETTINGS*/

export const revalidate = 300;

export const metadata = {
  title: "Dholera Blogs: Plot Investment Guides | Dholera Times",
  description:
    "Read the latest blogs on Dholera Smart City, plots, investment opportunities, and real estate trends. Explore expert insights and project updates.",
  alternates: {
    canonical: "https://www.dholeratimes.com/dholera-updates/blogs",
  },
  robots: { index: true, follow: true },
};

/* CACHED BLOGS*/

const getCachedBlogs = unstable_cache(
  async () => {
    const startTime = performance.now();

    try {
      const data = await getblogs();

      if (!Array.isArray(data)) {
        throw new Error("Invalid blog data returned from Sanity");
      }

      return data;
    } finally {
      if (process.env.NODE_ENV === "development") {
        console.log(
          `[Sanity] getblogs: ${(performance.now() - startTime).toFixed(0)}ms`,
        );
      }
    }
  },
  ["dholera-public-blogs-v3"],
  {
    revalidate: 300,
    tags: ["dholera-blogs"],
  },
);

/* DATE SORTING AND DEDUPLICATION */

function normalizeUniquePosts(posts) {
  const bySlug = new Map();

  for (const post of posts) {
    const slug = post?.slug?.current?.trim();
    if (!slug || slug === "#") continue;

    // Slug is the public article identity; IDs may differ for duplicates.
    const existing = bySlug.get(slug);
    if (!existing || getBlogRecency(post) > getBlogRecency(existing)) {
      bySlug.set(slug, post);
    }
  }

  return [...bySlug.values()].sort((a, b) => {
    const difference = getBlogRecency(b) - getBlogRecency(a);
    return difference || a.slug.current.localeCompare(b.slug.current);
  });
}

/* BLOGS PAGE*/

async function BlogsPage() {
  let posts = [];
  let legalSlugs = new Set();

  try {
    const [postsData, legalPosts] = await Promise.all([
      getCachedBlogs(),
      getLegalDocumentationPosts(),
    ]);

    posts = normalizeUniquePosts(postsData);
    legalSlugs = new Set(legalPosts.map((post) => post.slug.current));
  } catch (error) {
    if (isContentUnavailable(error)) throw error;
    console.error("Error fetching blog posts:", error);
  }

  /* NORMALIZE POSTS*/

  const safePosts = posts.map((post) => ({
    ...post,
    author: post.author || "Dholera Times",
    mainImage: post.mainImage || null,
    slug: post.slug || { current: "#" },
  }));

  /* RECENT POSTS*/

  const trendingBlogs = safePosts.slice(0, 2);

  return (
    <main className="min-h-screen bg-white">
      <h1 className="sr-only">Dholera Smart City Blogs and Updates</h1>

      {/* HERO*/}

      <BlogHero />

      {/* MAIN CONTENT*/}

      <div className="max-w-8xl mx-auto px-4 py-8 md:ml-12 md:mr-12 md:py-12">
        <div className="flex flex-col gap-6 lg:flex-row">
          {/* BLOG GRID*/}

          <div className="lg:w-3/4">
            <BlogGrid>
              {safePosts.map((post) => (
                <BlogCard
                  key={post._id}
                  post={post}
                  basePath={
                    legalSlugs.has(post.slug.current) ? LEGAL_DOCUMENT_PATH : undefined
                  }
                  prefetch={legalSlugs.has(post.slug.current)}
                />
              ))}
            </BlogGrid>
          </div>

          {/* SIDEBAR*/}

          <div
            className="
              lg:sticky lg:top-[-178px] lg:z-30 lg:mt-0
              lg:w-1/4 lg:self-start
            "
          >
            {/* LEAD FORM*/}

            <LeadForm
              title="Plan Your Dholera Investment"
              buttonName="Get Property Details"
            />

            {/* RECENT POSTS*/}

            <div
              className="
                relative mt-10 overflow-hidden rounded-2xl
                border border-black/10 bg-white p-5
                shadow-[0_8px_26px_rgba(0,0,0,0.05)]
                sm:p-6 lg:mt-10
              "
            >
              {/* ACCENT*/}

              <div
                aria-hidden="true"
                className="mb-4 h-1 w-10 rounded-full bg-[#FFA000]"
              />

              {/* HEADING*/}

              <h2
                className="
                  text-[20px] font-semibold leading-[1.3]
                  tracking-[-0.02em] text-black sm:text-[21px]
                "
              >
                Recent Posts
              </h2>

              {/* POSTS*/}

              <div className="mt-5 divide-y divide-black/10">
                {trendingBlogs.map((post) => (
                  <TrendingBlogItem
                    key={post._id}
                    post={post}
                    basePath={
                      legalSlugs.has(post.slug.current) ? LEGAL_DOCUMENT_PATH : undefined
                    }
                    prefetch={legalSlugs.has(post.slug.current)}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default withContentFallback(BlogsPage);
