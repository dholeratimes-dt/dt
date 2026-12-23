"use client";

import { useEffect, useRef, useState } from "react";
import { getImageProps } from "next/image";
import GalleryVideoOverlay from "./GalleryVideoOverlay";
import GalleryModal from "./GalleryModal";

const MOBILE_VISIBLE_CARDS = 6;
const ANIMATION_MS = 280;
const CARD_TRANSITION = "transform 360ms cubic-bezier(0.22,1,0.36,1), opacity 260ms ease";
const EXIT_TRANSITION = "transform 280ms cubic-bezier(0.22,1,0.36,1), opacity 220ms ease";
const MOBILE_IMAGE_SIZES = "(max-width: 323px) 246px, (max-width: 403px) 76vw, 306px";
const EMPTY_IMAGE = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";

function getMobileImageProps(image) {
  return getImageProps({
    src: image.src,
    alt: image.alt,
    fill: true,
    quality: 65,
    sizes: MOBILE_IMAGE_SIZES,
    draggable: false,
    className: "pointer-events-none select-none object-cover object-center",
  }).props;
}

/* FAN POSITIONS*/

const fanPositions = [
  { x: 0, y: 0, rotate: 0, scale: 1 },
  { x: 23, y: -15, rotate: 16, scale: 0.98 },
  { x: 17, y: -23, rotate: 11, scale: 0.973 },
  { x: 10, y: -28, rotate: 6, scale: 0.966 },
  { x: 2, y: -30, rotate: 1, scale: 0.959 },
  { x: -7, y: -28, rotate: -5, scale: 0.952 },
];

/* TRANSFORM HELPERS*/

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function mix(from, to, progress) {
  return from + (to - from) * progress;
}

function wrap(index, length) {
  return ((index % length) + length) % length;
}

function getTransform(position, dragX, width) {
  const current = fanPositions[position];
  const distance = Math.max(90, width * 0.3);
  const progress = clamp(Math.abs(dragX) / distance, 0, 1);
  let { x, y, rotate, scale } = current;

  if (position === 0) {
    x = dragX;
    y = Math.min(Math.abs(dragX) * 0.01, 5);
    rotate = clamp((dragX / Math.max(width, 1)) * 10, -9, 9);
    scale = 1;
  } else {
    const forward = fanPositions[position - 1];
    x = mix(x, forward.x, progress);
    y = mix(y, forward.y, progress);
    rotate = mix(rotate, forward.rotate, progress);
    scale = mix(scale, forward.scale, progress);
  }

  return `translate3d(calc(-50% + ${x}px), ${y}px, 0) rotate(${rotate}deg) scale(${scale})`;
}

/* MOBILE CARD*/

function MobileGalleryCard({ image, position }) {
  const imageProps = getMobileImageProps(image);

  return (
    <>
      <span className="relative block aspect-[4/3] w-full shrink-0 overflow-hidden bg-black/[0.035]">
        <picture>
          <source media="(max-width: 639px)" srcSet={imageProps.srcSet} sizes={imageProps.sizes} />
          {/* The media source avoids downloading hidden phone thumbnails on desktop. */}
          <img
            {...imageProps}
            alt={image.alt}
            srcSet={undefined}
            sizes={undefined}
            src={EMPTY_IMAGE}
            loading={position <= 1 ? "eager" : "lazy"}
            fetchPriority={position === 0 ? "auto" : "low"}
          />
        </picture>
        {image.link && <GalleryVideoOverlay />}
      </span>
      <span className="flex h-[68px] min-h-[68px] items-center bg-gradient-to-b from-[#F1F1F1] to-[#D8D8D8] px-5">
        <span className="line-clamp-2 text-[14.5px] font-semibold leading-[1.28] tracking-[-0.012em] text-black min-[390px]:text-[15px]">
          {image.alt}
        </span>
      </span>
    </>
  );
}

/* ARROW ICON*/

function ArrowIcon({ direction }) {
  return (
    <svg
      aria-hidden="true"
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {direction === "left" ? (
        <path d="m15 18-6-6 6-6" />
      ) : (
        <path d="m9 18 6-6-6-6" />
      )}
    </svg>
  );
}

/* MOBILE GALLERY*/

export default function GalleryMobileFan({ items }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [selected, setSelected] = useState(null);

  const stackRef = useRef(null);
  const activeCardRef = useRef(null);
  const pointerStartRef = useRef({ x: 0, y: 0 });
  const pointerActiveRef = useRef(false);
  const pointerIdRef = useRef(null);
  const gestureAxisRef = useRef(null);
  const animatingRef = useRef(false);
  const suppressClickRef = useRef(false);
  const cardWidthRef = useRef(290);
  const dragRef = useRef(0);
  const frameRef = useRef(null);
  const timerRef = useRef(null);
  const suppressTimerRef = useRef(null);
  const restoreFocusRef = useRef(false);

  const visibleCount = Math.min(MOBILE_VISIBLE_CARDS, items.length);
  const visibleItems = Array.from(
    { length: visibleCount },
    (_, position) => items[(currentIndex + position) % items.length],
  );

  /* CLEAN UP ANIMATION WORK*/

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      if (timerRef.current !== null) clearTimeout(timerRef.current);
      if (suppressTimerRef.current !== null) clearTimeout(suppressTimerRef.current);
    };
  }, []);

  /* KEEP THE PREVIOUS IMAGE READY WITHOUT DELAYING THE FIRST PAINT */

  useEffect(() => {
    if (restoreFocusRef.current) {
      activeCardRef.current?.focus({ preventScroll: true });
      restoreFocusRef.current = false;
    }
    if (items.length <= 1 || !window.matchMedia("(max-width: 639px)").matches) return;

    const connection = window.navigator.connection;
    if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType || "")) return;

    const preloadPrevious = () => {
      const props = getMobileImageProps(items[wrap(currentIndex - 1, items.length)]);
      const thumbnail = new window.Image();
      thumbnail.decoding = "async";
      thumbnail.fetchPriority = "low";
      thumbnail.sizes = props.sizes;
      thumbnail.srcset = props.srcSet;
      thumbnail.src = props.src;
      thumbnail.decode?.().catch(() => {});
    };

    if (window.requestIdleCallback) {
      const idle = window.requestIdleCallback(preloadPrevious, { timeout: 1500 });
      return () => window.cancelIdleCallback(idle);
    }
    const timer = setTimeout(preloadPrevious, 500);
    return () => clearTimeout(timer);
  }, [currentIndex, items]);

  /* UPDATE TRANSFORMS WITHOUT REACT RENDERING*/

  function applyTransforms(dragX, mode) {
    const cards = stackRef.current?.children;
    if (!cards) return;

    for (let position = 0; position < cards.length; position += 1) {
      const element = cards[position];
      element.style.transition = mode === "drag"
        ? "none"
        : mode === "exit" && position === 0
          ? EXIT_TRANSITION
          : CARD_TRANSITION;
      element.style.transform = getTransform(
        position,
        dragX,
        cardWidthRef.current,
      );
    }
  }

  function cancelFrame() {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }

  function releaseClickSuppression() {
    if (suppressTimerRef.current !== null) clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = setTimeout(() => {
      suppressClickRef.current = false;
      suppressTimerRef.current = null;
    }, 0);
  }

  /* SWIPE AND ARROW NAVIGATION*/

  function navigate(direction) {
    if (animatingRef.current || items.length <= 1) return;

    cancelFrame();
    restoreFocusRef.current = document.activeElement === activeCardRef.current;
    pointerActiveRef.current = false;
    pointerIdRef.current = null;
    animatingRef.current = true;
    suppressClickRef.current = true;
    setIsAnimating(true);

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      setCurrentIndex((index) => wrap(index + (direction < 0 ? 1 : -1), items.length));
      animatingRef.current = false;
      setIsAnimating(false);
      releaseClickSuppression();
      return;
    }

    const distance = direction * Math.max(cardWidthRef.current * 1.4, 380);
    applyTransforms(distance, "exit");
    if (timerRef.current !== null) clearTimeout(timerRef.current);

    timerRef.current = setTimeout(() => {
      setCurrentIndex((index) => wrap(index + (direction < 0 ? 1 : -1), items.length));
      dragRef.current = 0;
      animatingRef.current = false;
      setIsAnimating(false);
      timerRef.current = null;
      releaseClickSuppression();
    }, ANIMATION_MS);
  }

  /* POINTER EVENTS*/

  function handlePointerDown(event) {
    if (animatingRef.current || pointerActiveRef.current || event.isPrimary === false || (event.pointerType === "mouse" && event.button !== 0)) return;

    if (suppressTimerRef.current !== null) {
      clearTimeout(suppressTimerRef.current);
      suppressTimerRef.current = null;
    }
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
    pointerIdRef.current = event.pointerId;
    gestureAxisRef.current = null;
    cardWidthRef.current = activeCardRef.current?.getBoundingClientRect().width || 290;
    dragRef.current = 0;
    suppressClickRef.current = false;
    pointerActiveRef.current = true;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function handlePointerMove(event) {
    if (!pointerActiveRef.current || event.pointerId !== pointerIdRef.current || animatingRef.current) return;

    const dx = event.clientX - pointerStartRef.current.x;
    const dy = event.clientY - pointerStartRef.current.y;
    if (!gestureAxisRef.current) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) <= 8) return;
      gestureAxisRef.current = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      suppressClickRef.current = true;
    }
    if (gestureAxisRef.current !== "x") return;

    suppressClickRef.current = true;
    dragRef.current = dx;
    if (frameRef.current !== null) return;

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      applyTransforms(dragRef.current, "drag");
    });
  }

  function handlePointerEnd(event) {
    if (!pointerActiveRef.current || event.pointerId !== pointerIdRef.current || animatingRef.current) return;

    pointerActiveRef.current = false;
    pointerIdRef.current = null;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    cancelFrame();
    const dx = gestureAxisRef.current === "x" ? event.clientX - pointerStartRef.current.x : 0;
    const threshold = Math.max(60, cardWidthRef.current * 0.2);

    if (items.length > 1 && dx <= -threshold) {
      navigate(-1);
    } else if (items.length > 1 && dx >= threshold) {
      navigate(1);
    } else {
      dragRef.current = 0;
      applyTransforms(0, "settle");
      if (suppressClickRef.current) releaseClickSuppression();
    }
  }

  function handlePointerCancel(event) {
    if (event.pointerId !== pointerIdRef.current) return;
    pointerActiveRef.current = false;
    pointerIdRef.current = null;
    dragRef.current = 0;
    suppressClickRef.current = true;
    cancelFrame();
    applyTransforms(0, "settle");
    releaseClickSuppression();
  }

  /* ACTIVE CARD CLICK*/

  function handleActiveClick(image) {
    if (animatingRef.current) return;
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    setSelected(image);
  }

  if (!items.length) return null;

  return (
    <section
      aria-label="Swipeable Dholera gallery"
      className="relative overflow-hidden bg-gradient-to-b from-black via-black to-[#111111] sm:hidden"
    >
      {/* BACKGROUND GLOW*/}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-[300px] w-[300px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,160,0,0.1),transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 h-[290px] w-[290px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,160,0,0.1),transparent_70%)]"
      />
      <div className="relative z-20 mx-auto w-full max-w-[460px] px-3 pb-7">
        {/* FAN CARDS*/}
        <div
          ref={stackRef}
          role="group"
          aria-label="Swipeable Dholera gallery"
          className="relative mx-auto h-[358px] w-full min-[375px]:h-[373px] min-[414px]:h-[386px]"
        >
          {visibleItems.map((image, position) => (
            <button
              key={image.id}
              ref={position === 0 ? activeCardRef : null}
              type="button"
              tabIndex={position === 0 ? 0 : -1}
              aria-hidden={position === 0 ? undefined : true}
              aria-label={position === 0
                ? `${image.link ? "Play" : "View"} ${image.alt}. Swipe or use the arrow buttons to navigate.`
                : undefined}
              onDragStart={(event) => event.preventDefault()}
              onPointerDown={position === 0 ? handlePointerDown : undefined}
              onPointerMove={position === 0 ? handlePointerMove : undefined}
              onPointerUp={position === 0 ? handlePointerEnd : undefined}
              onPointerCancel={position === 0 ? handlePointerCancel : undefined}
              onLostPointerCapture={position === 0 ? handlePointerCancel : undefined}
              onClick={position === 0 ? () => handleActiveClick(image) : undefined}
              onKeyDown={position === 0 ? (event) => {
                if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                  event.preventDefault();
                  navigate(event.key === "ArrowLeft" ? 1 : -1);
                }
              } : undefined}
              style={{
                transform: getTransform(position, 0, 290),
                transformOrigin: "50% 82%",
                transition: CARD_TRANSITION,
                zIndex: position === 0 ? 120 : 100 - position,
                pointerEvents: position === 0 ? "auto" : "none",
                touchAction: "pan-y",
                userSelect: "none",
                WebkitUserSelect: "none",
                WebkitTouchCallout: "none",
                willChange: position <= 1 ? "transform" : "auto",
                boxShadow: position === 0 ? "0 18px 48px rgba(0,0,0,0.4)" : "none",
                backfaceVisibility: "hidden",
              }}
              className="group absolute left-1/2 top-[36px] flex w-[76vw] min-w-[246px] max-w-[306px] flex-col overflow-hidden rounded-[18px] bg-white text-left outline-none focus-visible:ring-2 focus-visible:ring-[#FFA000] focus-visible:ring-offset-2 focus-visible:ring-offset-black motion-reduce:!transition-none"
            >
              <MobileGalleryCard image={image} position={position} />
            </button>
          ))}
        </div>
        {/* ARROW CONTROLS*/}
        <div className="relative z-40 mt-1 flex items-center justify-center gap-4 pb-1">
          <button
            type="button"
            onClick={() => navigate(1)}
            disabled={isAnimating || items.length <= 1}
            aria-label="Previous gallery image"
            className="group flex h-8 w-8 shrink-0 touch-manipulation items-center justify-center rounded-full border border-white/10 bg-white/10 text-white/80 shadow-[0_4px_14px_rgba(0,0,0,0.18)] backdrop-blur-sm transition-[background-color,border-color,color,transform,opacity] duration-200 active:scale-90 hover:border-white/20 hover:bg-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFA000] focus-visible:ring-offset-2 focus-visible:ring-offset-black disabled:cursor-not-allowed disabled:opacity-35 motion-reduce:transform-none"
          >
            <ArrowIcon direction="left" />
          </button>
          <div className="flex min-w-[72px] flex-col items-center justify-center gap-0.5">
            <span className="select-none text-[11px] font-semibold uppercase tracking-[0.22em] text-white/95">
              Swipe
            </span>
            <span
              aria-live="polite"
              className="text-[9px] font-medium tracking-[0.08em] text-white/45"
            >
              {currentIndex + 1} / {items.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            disabled={isAnimating || items.length <= 1}
            aria-label="Next gallery image"
            className="group flex h-8 w-8 shrink-0 touch-manipulation items-center justify-center rounded-full border border-white/10 bg-white/10 text-white/80 shadow-[0_4px_14px_rgba(0,0,0,0.18)] backdrop-blur-sm transition-[background-color,border-color,color,transform,opacity] duration-200 active:scale-90 hover:border-white/20 hover:bg-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFA000] focus-visible:ring-offset-2 focus-visible:ring-offset-black disabled:cursor-not-allowed disabled:opacity-35 motion-reduce:transform-none"
          >
            <ArrowIcon direction="right" />
          </button>
        </div>
      </div>
      {/* ON-DEMAND MODAL*/}
      {selected && (
        <GalleryModal image={selected} onClose={() => setSelected(null)} />
      )}
    </section>
  );
}
