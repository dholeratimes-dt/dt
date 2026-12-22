import { withContentFallback } from "@/lib/contentFallback";
import {
  LEGAL_DOCUMENT_PATH,
  getLegalDocumentationPosts,
} from "@/sanity/lib/legalDocumentation";
import BlogHero from "../components/blog/BlogHero";
import BlogCard from "../dholera-updates/blogs/BlogCard";
import BlogGrid from "../dholera-updates/blogs/MobileBlog";
import hero from "@/assets/legalDoument/Legal Documentation_desktop.webp";
import heroM from "@/assets/legalDoument/Legal Documentation_ Phone.webp";

const CARD_IMAGE_SIZES = `
  (max-width: 639px) calc(100vw - 32px),
  (max-width: 767px) calc(50vw - 36px),
  (max-width: 1023px) calc(50vw - 60px),
  (max-width: 1439px) calc(33.333vw - 48px),
  432px
`;

export const revalidate = 3600;

export const metadata = {
  title: "Dholera Land Legal Documents Guide | Dholera Times",
  description:
    "Dholera legal document guides: Plan Pass, Property Card, NA Permission, NOC, Sale Deed and Mutation. Check these before buying a plot.",
  alternates: {
    canonical: `https://www.dholeratimes.com${LEGAL_DOCUMENT_PATH}`,
  },
  robots: { index: true, follow: true },
};

async function LegalDocumentPage() {
  // Let fetch failures reach the route error boundary so a temporary CMS
  // outage never replaces a cached list with an empty successful response.
  const posts = await getLegalDocumentationPosts();

  return (
    <main className="min-h-screen bg-white">
      <BlogHero
        desktopImage={hero}
        mobileImage={heroM}
        alt="Dholera legal documents and plot verification guides"
      />

      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 md:px-12 md:py-12">
        <div className="mb-7 md:mb-9">
          <h1 className="text-left text-[28px] font-bold leading-[1.2] tracking-[-0.025em] text-black sm:text-[30px] md:text-[32px] lg:text-[34px]">
            Dholera Land{" "}
            <span className="text-brand">Legal Documents</span>
          </h1>
        </div>

        {posts.length > 0 ? (
          <BlogGrid label="Legal document blogs">
            {posts.map((post) => (
              <BlogCard
                key={post._id}
                post={post}
                imageSizes={CARD_IMAGE_SIZES}
                basePath={LEGAL_DOCUMENT_PATH}
              />
            ))}
          </BlogGrid>
        ) : (
          <p className="rounded-xl border border-[#FFA000]/30 bg-[#FFA000]/5 p-6 text-black/70">
            Legal document guides will be available here soon.
          </p>
        )}
      </div>
    </main>
  );
}

export default withContentFallback(LegalDocumentPage);
