import { client } from "@/sanity/lib/publicClient";
import { resolvePostLinks } from "./contentLinks";

// Fetch only the eight cards displayed on the homepage, without article bodies.
export async function getHomeUpdates() {
  const posts = await client.fetch(`*[
    _type == "post" && site == "dholera-times" && defined(slug.current)
    && !(_id in path("drafts.**")) && !(_id in path("versions.**"))
    && ("Blog" in categories[]->title || "News" in categories[]->title)
  ] | order(coalesce(publishedAt, createdAt, _createdAt) desc, _id asc)[0...8] {
    _id, title, slug, mainImage, createdAt, publishedAt, _createdAt,
    "_type": select("Blog" in categories[]->title => "blog", "news")
  }`, {}, { next: { revalidate: 3600, tags: ["home-updates"] }, useCdn: true, perspective: "published" });
  return resolvePostLinks(posts, (post) => post._type === "blog"
    ? "/dholera-updates/blogs" : "/dholera-updates/latest-updates");
}
