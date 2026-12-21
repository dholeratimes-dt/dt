// app/api/revalidate/route.js
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { invalidateContentCache } from "@/sanity/lib/publicClient";

export async function POST(request) {
  const secret = request.nextUrl.searchParams.get("secret");
  const expectedSecret = process.env.REVALIDATION_SECRET;
  if (!expectedSecret || secret !== expectedSecret) {
    return NextResponse.json({ message: "Invalid secret" }, { status: 401 });
  }

  await invalidateContentCache();
  revalidateTag("sanity-public");
  revalidatePath("/sitemap.xml");
  revalidatePath("/");
  revalidateTag("home-updates");
  revalidateTag("dholera-blogs");
  revalidateTag("dholera-blog-detail");
  revalidateTag("dholera-news");
  revalidateTag("dholera-news-detail");
  revalidateTag("dholera-sir-detail");
  revalidateTag("dholera-sir-project-info");
  revalidatePath("/dholera-updates/blogs");
  revalidatePath("/legal-document");
  revalidatePath("/legal-document/[slug]", "page");
  revalidatePath("/dholera-updates/blogs/[slug]", "page");
  revalidatePath("/dholera-updates/latest-updates");
  revalidatePath("/dholera-updates/latest-updates/[slug]", "page");
  revalidatePath("/dholera-sir");
  revalidatePath("/dholera-sir/[slug]", "page");

  revalidateTag("redirect");
  return NextResponse.json({ revalidated: true });
}

