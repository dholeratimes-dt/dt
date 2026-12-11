import Link from "next/link";
import SanityImage from "../../components/blog/SanityImage";
import { getVisibleBlogDate } from "@/lib/blogDates";

/* DATE FORMATTER*/

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "Asia/Kolkata",
});

/* DATE HELPER*/

function getPublicationDate(dateString) {
  if (!dateString) {
    return null;
  }

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return {
    dateTime: date.toISOString(),
    display: dateFormatter.format(date),
  };
}

/* BLOG CARD*/

const DEFAULT_IMAGE_SIZES = `
  (max-width: 639px) calc(100vw - 32px),
  (max-width: 767px) calc(50vw - 28px),
  (max-width: 1023px) calc(50vw - 76px),
  calc(25vw - 54px)
`;

export default function BlogCard({
  post,
  imageSizes = DEFAULT_IMAGE_SIZES,
  basePath = "/dholera-updates/blogs",
  prefetch = false,
}) {
  if (!post) {
    return null;
  }

  const slug = post.slug?.current;

  const href =
    slug && slug !== "#"
      ? `${basePath}/${slug}`
      : basePath;

  const visibleDate = getVisibleBlogDate(post);
  const publishedDate = getPublicationDate(visibleDate?.dateTime);

  return (
    <article
      className="
        group flex min-w-0 flex-col overflow-hidden
        rounded-xl border border-[#FFA000]/30 bg-white
        shadow-[0_5px_18px_rgba(0,0,0,0.045)]
        transition-[border-color,transform] duration-300 ease-out
        md:hover:-translate-y-1 md:hover:border-[#FFA000]/50
        focus-within:border-[#FFA000]
        motion-reduce:transform-none motion-reduce:transition-none
      "
    >
      <Link
        href={post.href || href}
        prefetch={prefetch}
        className="
          flex h-full min-w-0 flex-col rounded-[inherit]
          focus-visible:outline-none focus-visible:ring-2
          focus-visible:ring-inset focus-visible:ring-[#FFA000]
        "
      >
        {/* IMAGE*/}

        <div
          className="
            relative aspect-[2/1] w-full shrink-0
            overflow-hidden bg-black/[0.025]
          "
        >
          {post.mainImage?.asset ? (
            <SanityImage
              image={post.mainImage}
              width={1200}
              height={600}
              alt={
                post.mainImage?.alt ||
                post.title ||
                "Dholera blog"
              }
              fill
              sizes={imageSizes}
              className="
                object-cover object-center
                transition-transform duration-300 ease-out
                md:group-hover:scale-[1.025]
                motion-reduce:transform-none
                motion-reduce:transition-none
              "
            />
          ) : (
            <div
              className="
                flex h-full w-full items-center justify-center
                bg-gradient-to-br from-[#FFA000]/10
                via-[#FFA000]/5 to-white
              "
            >
              <span className="text-[14px] font-medium text-black/45">
                No image available
              </span>
            </div>
          )}
        </div>

        {/* CONTENT*/}

        <div
          className="
            flex flex-1 flex-col bg-white
            px-3 pb-3 pt-4
            min-[414px]:p-5 sm:p-3
          "
        >
          {/* TITLE*/}

          <h2
            className="
              line-clamp-2 min-h-[50px]
              text-[17px] font-semibold leading-[25px]
              tracking-[-0.015em] text-black
              sm:min-h-[52px] sm:text-[17px] sm:leading-[26px]
              lg:text-[18px] lg:leading-[27px]
            "
          >
            {post.title || "Dholera Smart City Update"}
          </h2>

          {/* DIVIDER*/}

          <div className="mt-4 border-t border-black/10" />

          {/* DATE + READ MORE*/}

          <div
            className="
              mt-auto flex min-h-[38px] items-end
              justify-between gap-3 pb-1
            "
          >
            {publishedDate && (
              <time
                dateTime={publishedDate.dateTime}
                title={`${visibleDate.label}: ${visibleDate.formatted}`}
                className="
                  shrink-0 text-[13px] font-normal
                  leading-5 text-black/60 sm:text-[14px]
                "
              >
                {publishedDate.display}
              </time>
            )}

            <span
              className="
                inline-flex shrink-0 items-center whitespace-nowrap
                text-[14px] font-semibold leading-5 text-[#E69000]
                transition-colors duration-200
                group-hover:text-[#E69000]
                sm:text-[15px]
                motion-reduce:transition-none
              "
            >
              Read More →
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
