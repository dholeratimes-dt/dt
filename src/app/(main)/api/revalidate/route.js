// app/api/revalidate/route.js
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { invalidateContentCache } from "@/sanity/lib/publicClient";
import { ignoredSanityEvent } from "@/lib/sanityWebhook.mjs";

export async function POST(request) {
  const secret = request.nextUrl.searchParams.get("secret");
  const expectedSecret = process.env.REVALIDATION_SECRET;
  if (!expectedSecret || secret !== expectedSecret) {
    return NextResponse.json({ message: "Invalid secret" }, { status: 401 });
  }

  const text = await request.text();
  let body = null;
  if (text.trim()) {
    try { body = JSON.parse(text); }
    catch { return NextResponse.json({ message: "Invalid JSON" }, { status: 400 }); }
  }
  const ignored = ignoredSanityEvent({
    body, headers: request.headers,
    projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
    dataset: process.env.NEXT_PUBLIC_SANITY_DATASET,
  });
  if (ignored) return NextResponse.json({ revalidated: false, ignored });

  // Sanity's delivery key identifies a single notification. A transaction ID
  // can cover several different document changes and must not deduplicate them.
  const revalidated = await invalidateContentCache({
    eventId: request.headers.get("idempotency-key"),
  }, () => {
    revalidateTag("sanity-public");
    revalidateTag("sanity-post-index");
    revalidatePath("/sitemap.xml");
    revalidatePath("/llms.txt");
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
  });
  if (!revalidated) return NextResponse.json({ revalidated: false, ignored: "duplicate-delivery" });
  return NextResponse.json({ revalidated: true });
}

