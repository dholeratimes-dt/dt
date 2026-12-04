import { getImageProps } from "next/image";
import hero from "@/assets/DTBlogBanner.webp";
import heroM from "@/assets/DT-Blog-phone.webp";


export default function BlogHero({
  alt = "Dholera Smart City Gujarat",
  desktopImage = hero,
  mobileImage = heroM,
}) {
  const { props: desktopImageProps } = getImageProps({
    src: desktopImage,
    alt,
    sizes: "100vw",
    quality: 65,
  });
  const { props: mobileImageProps } = getImageProps({
    src: mobileImage,
    alt,
    sizes: "100vw",
    quality: 65,
  });

  return (
    <div className="relative w-full overflow-hidden bg-black">
      <link
        rel="preload"
        as="image"
        media="(min-width: 768px)"
        imageSrcSet={desktopImageProps.srcSet}
        imageSizes="100vw"
        fetchPriority="high"
      />
      <link
        rel="preload"
        as="image"
        media="(max-width: 767.98px)"
        imageSrcSet={mobileImageProps.srcSet}
        imageSizes="100vw"
        fetchPriority="high"
      />
      <picture
        className="relative block aspect-[var(--banner-mobile-ratio)] w-full md:aspect-[var(--banner-desktop-ratio)]"
        style={{
          // Match the blog banner's layout even when the artwork has a different shape.
          "--banner-mobile-ratio": `${heroM.width} / ${heroM.height}`,
          "--banner-desktop-ratio": `${hero.width} / ${hero.height}`,
        }}
      >
        <source
          media="(min-width: 768px)"
          srcSet={desktopImageProps.srcSet}
          sizes="100vw"
          width={desktopImage.width}
          height={desktopImage.height}
        />
        <img
          {...mobileImageProps}
          alt={alt}
          data-blog-hero=""
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 block h-full w-full object-cover object-top"
        />
      </picture>
    </div>
  );
}
