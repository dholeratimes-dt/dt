import {
  removeBlogBodyDateBlocks,
  resolveBlogDates,
} from "../../../../lib/blogDates.js";

const BLOGS_URL = "https://www.dholeratimes.com/dholera-updates/blogs";
const SITE_NAME = "Dholera Times";
const DESCRIPTION_LENGTH = 160;

function cleanText(value) {
  if (typeof value !== "string") return "";

  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function getArticleExcerpt(body) {
  return removeBlogBodyDateBlocks(body)
    .filter(
      (block) =>
        block?._type === "block" &&
        (!block.style || block.style === "normal") &&
        !block.listItem,
    )
    .map((block) =>
      cleanText(
        (block.children || []).map((child) => child?.text || "").join(""),
      ),
    )
    .filter(Boolean)
    .join(" ");
}

function shortenDescription(text) {
  if (text.length <= DESCRIPTION_LENGTH) return text;

  const preview = text.slice(0, DESCRIPTION_LENGTH - 1);
  const wordBoundary = preview.lastIndexOf(" ");
  const shortened = wordBoundary > 0 ? preview.slice(0, wordBoundary) : preview;

  return `${shortened.replace(/[\s,;:\-]+$/g, "")}\u2026`;
}

export function getBlogSeo(post, slug = post?.slug?.current || "") {
  const articleTitle = cleanText(post?.title) || cleanText(slug.replace(/-/g, " "));
  // Keep editorial SEO copy intact. Never replace an empty field with the
  // site's generic metadata or add a year that is absent from the article.
  const title = cleanText(post?.metaTitle) || articleTitle;
  const description =
    cleanText(post?.metaDescription) ||
    shortenDescription(
      cleanText(post?.description) ||
        getArticleExcerpt(post?.body) ||
        `Read ${articleTitle} on ${SITE_NAME}.`,
    );

  return { title, description };
}

export function createBlogMetadata(post, slug = post.slug.current, baseUrl = BLOGS_URL) {
  const { title, description } = getBlogSeo(post, slug);
  const { originalPublicationDate, modificationDate } = resolveBlogDates(post);
  const url = `${baseUrl}/${encodeURIComponent(slug)}`;
  const imageUrl = post.ogImage || post.mainImage?.asset?.url;
  const images = imageUrl
    ? [{ url: imageUrl, alt: cleanText(post.mainImage?.alt) || title }]
    : undefined;

  return {
    title,
    description,
    keywords: post.keywords,
    alternates: { canonical: url },
    robots: "index, follow",
    authors: [{ name: SITE_NAME }],
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      url,
      title,
      description,
      publishedTime: originalPublicationDate,
      modifiedTime: modificationDate,
      ...(post.tags?.length && { tags: post.tags }),
      ...(images && { images }),
    },
    twitter: {
      card: imageUrl ? "summary_large_image" : "summary",
      site: "@dholeratimes",
      title,
      description,
      ...(images && { images }),
    },
  };
}
