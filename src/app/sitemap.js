// app/sitemap.js

import { getPublishedPostIndex } from "@/sanity/lib/postIndex";
import { getRedirects } from "@/lib/sanity.redirects";
import { resolveBlogDates } from "@/lib/blogDates";
import { createRedirectResolver } from "@/lib/redirectRoutes.mjs";
import { isContentUnavailable } from "@/lib/sanityAvailability.mjs";
import {
  LEGAL_DOCUMENT_PATH,
  getLegalDocumentationPosts,
} from "@/sanity/lib/legalDocumentation";

const BASE_URL = "https://www.dholeratimes.com";
export const revalidate = 3600;

export default async function sitemap() {
  const [posts, redirects, legalPosts] = await Promise.all([
    getPublishedPostIndex(),
    // Share the same redirect query/snapshot as middleware and article links.
    getRedirects(),
    getLegalDocumentationPosts(),
  ].map((result) => result.catch((error) => {
    // With no saved CMS result, still publish the known static URLs. Never
    // persist an empty replacement in the content cache or fail deployment.
    if (isContentUnavailable(error)) return [];
    throw error;
  })));

  const indexable = posts.filter(post => !post.noIndex && post.authorName === "Dholera Times");
  const blogs = indexable.filter(post => post.categories.includes("Blog"));
  const updates = indexable.filter(post => post.categories.includes("News"));
  const aboutDholera = indexable.filter(post => post.categories.includes("project-Info"));

  const staticPages = [
    {
      url: BASE_URL,
      priority: 1.0,
      changeFrequency: "daily",
    },

    {
      url: `${BASE_URL}/about`,
      priority: 0.7,
      changeFrequency: "monthly",
    },

    {
      url: `${BASE_URL}/contact/inquiry`,
      priority: 0.6,
      changeFrequency: "monthly",
    },
    {
      url: `${BASE_URL}/gallery/dholera-sir-progress`,
      priority: 0.5,
      changeFrequency: "monthly",
    },

    {
      url: `${BASE_URL}/dholera-updates/blogs`,
      priority: 0.8,
      changeFrequency: "daily",
    },
    {
      url: `${BASE_URL}${LEGAL_DOCUMENT_PATH}`,
      priority: 0.8,
      changeFrequency: "daily",
    },

    {
      url: `${BASE_URL}/dholera-updates/latest-updates`,
      priority: 0.7,
      changeFrequency: "daily",
    },

    {
      url: `${BASE_URL}/dholera-sir`,
      priority: 0.7,
      changeFrequency: "monthly",
    },

    {
      url: `${BASE_URL}/nri-investment-guide-dholera`,
      priority: 0.7,
      changeFrequency: "monthly",
    },

    {
      url: `${BASE_URL}/copyright`,
      priority: 0.3,
      changeFrequency: "yearly",
    },

    {
      url: `${BASE_URL}/policies/privacy`,
      priority: 0.3,
      changeFrequency: "yearly",
    },

    {
      url: `${BASE_URL}/policies/termsandconditions`,
      priority: 0.3,
      changeFrequency: "yearly",
    },
  ];

  const legalSlugs = new Set(legalPosts.map((post) => post.slug.current));
  const blogUrls = blogs.filter((post) => !legalSlugs.has(post.slug)).map((post) => {
    const { modificationDate } = resolveBlogDates(post);

    return {
      url: `${BASE_URL}/dholera-updates/blogs/${post.slug}`,
      lastModified: modificationDate,
      changeFrequency: "daily",
      priority: 0.8,
    };
  });


  const updateUrls = updates.map((post) => ({
    url: `${BASE_URL}/dholera-updates/latest-updates/${post.slug}`,
    lastModified: post._updatedAt,
    changeFrequency: "daily",
    priority: 0.7,
  }));

  const legalUrls = legalPosts.filter((post) => !post.noIndex).map((post) => ({
    url: `${BASE_URL}${LEGAL_DOCUMENT_PATH}/${post.slug.current}`,
    lastModified: resolveBlogDates(post).modificationDate,
    changeFrequency: "daily",
    priority: 0.8,
  }));

  const aboutDholeraUrls = aboutDholera.map((post) => ({
    url: `${BASE_URL}/dholera-sir/${post.slug}`,
    lastModified: post._updatedAt,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const { getRedirect } = createRedirectResolver([
    ...redirects,
    ...legalPosts.map((post) => ({
      source: `/dholera-updates/blogs/${post.slug.current}`,
      destination: `${LEGAL_DOCUMENT_PATH}/${post.slug.current}`,
      statusCode: 308,
    })),
  ]);

  return [
    ...staticPages,
    ...updateUrls,
    ...blogUrls,
    ...legalUrls,
    ...aboutDholeraUrls,
  ].filter(({ url }) => !getRedirect(new URL(url).pathname));
}
