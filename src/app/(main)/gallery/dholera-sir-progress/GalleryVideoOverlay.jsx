export default function GalleryVideoOverlay() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2 py-1.5 text-[14px] font-semibold leading-5 text-white">
        <svg width="27" height="20" viewBox="0 0 28 20" fill="none">
          <rect width="28" height="20" rx="6" fill="#FF0000" />
          <path d="m11 5 8 5-8 5V5Z" fill="white" />
        </svg>
        YouTube Short
      </span>
      <span className="absolute left-1/2 top-1/2 flex h-[44px] w-[64px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[13px] bg-[#FF0000] shadow-[0_4px_16px_rgba(0,0,0,0.16)] transition-colors duration-200 group-hover:bg-[#E60000]">
        <svg width="22" height="24" viewBox="0 0 22 24" fill="none">
          <path d="m4 2 17 10L4 22V2Z" fill="white" />
        </svg>
      </span>
    </span>
  );
}
