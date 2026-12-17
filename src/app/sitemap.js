// app/sitemap.js

import { client } from "@/sanity/lib/client";
import { resolveBlogDates } from "@/lib/blogDates";
import { createRedirectResolver } from "@/lib/redirectRoutes.mjs";
import {
  LEGAL_DOCUMENT_PATH,
  getLegalDocumentationPosts,
} from "@/sanity/lib/legalDocumentation";

const BASE_URL = "https://www.dholeratimes.com";

const SANITY_OPTIONS = {
  next: {
    revalidate: 60,
  },
};

export default async function sitemap() {
  const [blogs, updates, aboutDholera, redirects, legalPosts, events] = await Promise.all([

    client.fetch(
      `
        *[
          _type == "post"
          && "Blog" in categories[]->title
          && site == "dholera-times"
          && defined(slug.current)
          && author->name == "Dholera Times"
          && slug.current != "" && slug.current != "#"
          && !(_id in path("drafts.**")) && !(_id in path("versions.**"))
          && coalesce(seo.noIndex, noIndex, false) == false
        ]
        | order(_updatedAt desc)
        {
          "slug": slug.current,
          createdAt,
          publishedAt,
          _createdAt,
          _updatedAt
        }
      `,
      {},
      SANITY_OPTIONS
    ),
    

    client.fetch(
      `
        *[
          _type == "post"
          &&
          "News" in categories[]->title
          &&
          site == "dholera-times"
          &&
          defined(slug.current)
          && author->name == "Dholera Times"
          && slug.current != "" && slug.current != "#"
          && !(_id in path("drafts.**")) && !(_id in path("versions.**"))
          &&
          coalesce(seo.noIndex, noIndex, false) == false
        ]
        | order(_updatedAt desc)
        {
          "slug": slug.current,
          _updatedAt
        }
      `,
      {},
      SANITY_OPTIONS
    ),

    client.fetch(
      `
        *[
          _type == "post"
          && "project-Info" in categories[]->title
          && site == "dholera-times"
          && defined(slug.current)
          && author->name == "Dholera Times"
          && slug.current != "" && slug.current != "#"
          && !(_id in path("drafts.**")) && !(_id in path("versions.**"))
          && coalesce(seo.noIndex, noIndex, false) == false
        ]
        | order(_updatedAt desc)
        {
          "slug": slug.current,
          _updatedAt
        }
      `,
      {},
      SANITY_OPTIONS
    ),

    // Old posts can remain published after their URLs move to another section.
    // Use the site's CMS rules to exclude those redirect sources from discovery.
    client.fetch(
      `*[_type == "redirect" && site == "dholera-times" && defined(source)
        && !(_id in path("drafts.**")) && !(_id in path("versions.**"))
      ]{ source, destination, permanent }`,
      {},
      SANITY_OPTIONS
    ),
    getLegalDocumentationPosts(),
    client.fetch(
      `
        *[
          _type == "event"
          && author->name == "Dholera Times"
          && defined(slug.current)
          && slug.current != "" && slug.current != "#"
          && !(_id in path("drafts.**")) && !(_id in path("versions.**"))
        ]
        | order(_updatedAt desc)
        {
          "slug": slug.current,
          _updatedAt
        }
      `,
      {},
      SANITY_OPTIONS
    ),
  ]);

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

  const eventUrls = events.map((event) => ({
    url: `${BASE_URL}/register/${event.slug}`,
    lastModified: event._updatedAt,
    changeFrequency: "monthly",
    priority: 0.5,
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
    ...eventUrls,
  ].filter(({ url }) => !getRedirect(new URL(url).pathname));
}
