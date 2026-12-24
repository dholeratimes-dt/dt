
"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { AUTO_POPUP_SCROLL_PERCENT } from "./popupTriggers";

// Load popup without showing a loading screen
const PopupForm = dynamic(() => import("./PopUpForm"), {
  ssr: false,
});

const CONTENT_LISTING_PATHS = [
  "/dholera-updates/blogs",
  "/dholera-updates/latest-updates",
  "/legal-document",
];

export default function DeferredPopupForm() {
  const pathname = usePathname() || "/";
  const [activePath, setActivePath] = useState(null);
  const previousPathRef = useRef(null);
  const listingReturnPathsRef = useRef(new Set());

  useEffect(() => {
    // Remember the originating listing, including blogs that open legal documents.
    if (
      CONTENT_LISTING_PATHS.includes(previousPathRef.current) &&
      CONTENT_LISTING_PATHS.some((path) => pathname.startsWith(`${path}/`))
    ) {
      listingReturnPathsRef.current.add(previousPathRef.current);
    }
    previousPathRef.current = pathname;

    const suppressAutoPopup = listingReturnPathsRef.current.has(pathname);

    // Clear the previous page's popup, including when returning to a listing.
    setActivePath(null);

    let triggered = false;
    let frame = 0;

    const open = () => {
      if (triggered) return;
      triggered = true;
      setActivePath(pathname);
    };

    const onClick = (event) => {
      if (
        event.target instanceof Element &&
        event.target.closest("[data-open-dholera-popup]")
      ) {
        open();
      }
    };

    const checkScroll = () => {
      frame = 0;

      const scrollable =
        document.documentElement.scrollHeight - window.innerHeight;

      if (
        scrollable > 0 &&
        (window.scrollY / scrollable) * 100 >=
          AUTO_POPUP_SCROLL_PERCENT
      ) {
        open();
      }
    };

    const onScroll = () => {
      if (!triggered && !frame) {
        frame = requestAnimationFrame(checkScroll);
      }
    };

    document.addEventListener("click", onClick);

    if (!suppressAutoPopup) {
      window.addEventListener("scroll", onScroll, {
        passive: true,
      });
    }

    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [pathname]);

  return activePath === pathname ? (
    <PopupForm key={pathname} initiallyOpen />
  ) : null;
}
