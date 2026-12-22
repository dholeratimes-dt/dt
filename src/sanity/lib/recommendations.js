import { unstable_cache } from "next/cache";
import { getblogs, getNews } from "./api";

// Every article shares these small card lists. Excluding the current article
// after retrieval avoids storing another almost-identical list for each slug.
const getBlogCards = unstable_cache(
  () => getblogs(6),
  ["dholera-blog-recommendations-v1"],
  { revalidate: 3600, tags: ["dholera-blogs"] },
);

const getNewsCards = unstable_cache(
  () => getNews(6),
  ["dholera-news-recommendations-v1"],
  { revalidate: 3600, tags: ["dholera-news"] },
);

function selectCards(posts, excludedSlug, limit) {
  return posts.filter((post) => post.slug?.current !== excludedSlug).slice(0, limit);
}

export async function getBlogRecommendations(slug, limit = 5) {
  return selectCards(await getBlogCards(), slug, limit);
}

export async function getNewsRecommendations(slug, limit = 5) {
  return selectCards(await getNewsCards(), slug, limit);
}
