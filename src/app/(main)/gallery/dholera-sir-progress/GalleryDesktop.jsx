import Image from "next/image";
import { galleryImages } from "./galleryData";
import GalleryDesktopInteractions from "./GalleryDesktopInteractions";
import GalleryVideoOverlay from "./GalleryVideoOverlay";

/* DESKTOP GALLERY CARD*/

function DesktopGalleryCard({ image }) {
  return (
    <a
      href={image.link || image.src.src}
      data-gallery-id={image.id}
      data-gallery-src={image.src.src}
      data-gallery-alt={image.alt}
      data-gallery-link={image.link || ""}
      aria-label={image.link ? `Play ${image.alt} video` : `View ${image.alt}`}
      className="group relative flex min-w-0 flex-col overflow-hidden rounded-[18px] bg-white text-left shadow-[0_6px_22px_rgba(0,0,0,0.12)] transition-[box-shadow,transform] duration-300 ease-out md:hover:-translate-y-1 md:hover:shadow-[0_16px_38px_rgba(0,0,0,0.16)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFA000] focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none"
    >
      {/* IMAGE*/}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-black/[0.035]">
        <Image
          src={image.src}
          alt={image.alt}
          fill
          loading="lazy"
          quality={65}
          sizes="(max-width: 767px) calc(50vw - 36px), (max-width: 1023px) calc(50vw - 44px), (max-width: 1343px) calc(33.333vw - 40px), 408px"
          className="object-cover transition-transform duration-500 ease-out md:group-hover:scale-[1.035] motion-reduce:transform-none motion-reduce:transition-none"
        />
        {image.link && <GalleryVideoOverlay />}
      </div>
      {/* TITLE*/}
      <div className="flex min-h-[72px] w-full flex-1 items-center bg-gradient-to-b from-[#F1F1F1] to-[#D8D8D8] px-5 py-4">
        <h2 className="text-[16px] font-semibold leading-[24px] tracking-[-0.01em] text-black sm:text-[17px] sm:leading-[25px]">
          {image.alt}
        </h2>
      </div>
    </a>
  );
}

/* DESKTOP GALLERY*/

export default function GalleryDesktop() {
  return (
    <section
      id="dholera-progress-desktop-gallery"
      aria-label="Dholera project progress gallery"
      className="hidden bg-white px-6 py-12 sm:block md:px-8 md:py-14 lg:py-16"
    >
      <div className="mx-auto w-full max-w-7xl">
        <div className="grid grid-cols-2 gap-6 lg:grid-cols-3 xl:gap-7">
          {galleryImages.map((image) => (
            <DesktopGalleryCard key={image.id} image={image} />
          ))}
        </div>
      </div>
      {/* LIGHTWEIGHT CLICK CONTROLLER*/}
      <GalleryDesktopInteractions />
    </section>
  );
}
