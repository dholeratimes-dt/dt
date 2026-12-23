import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import nextConfig from "../next.config.mjs";

const require = createRequire(import.meta.url);
const React = require("react");
const { JSDOM } = require("jsdom");
const { transformSync } = require("next/dist/build/swc");
const { getImgProps } = require("next/dist/shared/lib/get-img-props");
const { imageConfigDefault } = require("next/dist/shared/lib/image-config");
const { default: imageLoader } = require("next/dist/shared/lib/image-loader");
const getImageProps = props => getImgProps(props, {
  defaultLoader: imageLoader,
  imgConf: { ...imageConfigDefault, ...nextConfig.images },
});
const base = new URL("../src/app/(main)/gallery/dholera-sir-progress/", import.meta.url);
const items = Array.from({ length: 10 }, (_, index) => ({
  id: index + 1,
  src: `/project-${index + 1}.webp`,
  alt: `Project ${index + 1}`,
  link: "https://www.youtube.com/shorts/jm3u-IbngnA",
}));

function harness(t, { width = 390, reducedMotion = false, saveData = false } = {}) {
  const dom = new JSDOM('<body><div id="root"></div></body>', { url: "https://www.dholeratimes.com" });
  const previous = Object.fromEntries(["window", "document", "IS_REACT_ACT_ENVIRONMENT"].map(key => [key, globalThis[key]]));
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const { window } = dom;
  const { document } = window;
  const frames = new Map(), timers = new Map(), idle = new Map(), preloaded = [];
  let sequence = 0, time = 0;
  const schedule = (callback, delay = 0) => { timers.set(++sequence, { callback, due: time + delay }); return sequence; };
  window.matchMedia = query => ({ matches: query.includes("max-width") ? width < 640 : reducedMotion });
  window.requestIdleCallback = callback => { idle.set(++sequence, callback); return sequence; };
  window.cancelIdleCallback = id => idle.delete(id);
  Object.defineProperty(window.navigator, "connection", { value: { saveData } });
  const OriginalImage = window.Image;
  window.Image = function Image() {
    const image = new OriginalImage();
    image.decode = () => Promise.resolve();
    preloaded.push(image);
    return image;
  };
  const cache = new Map();
  function load(name) {
    if (cache.has(name)) return cache.get(name).exports;
    const compiledModule = { exports: {} };
    cache.set(name, compiledModule);
    const { code } = transformSync(readFileSync(new URL(`${name}.jsx`, base), "utf8"), {
      filename: `${name}.jsx`,
      jsc: { parser: { syntax: "ecmascript", jsx: true }, transform: { react: { runtime: "automatic" } }, target: "es2020" },
      module: { type: "commonjs" },
    });
    vm.runInNewContext(code, {
      module: compiledModule, exports: compiledModule.exports, window, document, URL, Element: window.Element,
      setTimeout: schedule, clearTimeout: id => timers.delete(id),
      requestAnimationFrame: callback => { frames.set(++sequence, callback); return sequence; },
      cancelAnimationFrame: id => frames.delete(id),
      require(name) {
        if (name.startsWith("./")) return load(name.slice(2));
        if (name === "next/image") return { __esModule: true, getImageProps, default: ({ fill, priority, quality, ...props }) => React.createElement("img", props) };
        return require(name);
      },
    });
    return compiledModule.exports;
  }
  const root = require("react-dom/client").createRoot(document.getElementById("root"));
  const act = callback => React.act(callback);
  const advance = async milliseconds => {
    const until = time + milliseconds;
    while (true) {
      const pending = [...timers].filter(([, timer]) => timer.due <= until).sort((a, b) => a[1].due - b[1].due)[0];
      if (!pending) break;
      const [id, timer] = pending;
      timers.delete(id);
      time = timer.due;
      await act(async () => timer.callback());
    }
    time = until;
  };
  const pointer = (target, type, x, y, pointerId = 1) => {
    const event = new window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
    Object.defineProperties(event, {
      pointerId: { value: pointerId }, pointerType: { value: "touch" }, isPrimary: { value: pointerId === 1 },
    });
    target.dispatchEvent(event);
  };
  t.after(async () => {
    await act(async () => root.unmount());
    assert.equal(frames.size, 0, "unmount cancels pending drag frames");
    assert.equal(timers.size, 0, "unmount cancels navigation and click timers");
    assert.equal(idle.size, 0, "unmount cancels image preparation");
    Object.assign(globalThis, previous);
    dom.window.close();
  });
  return {
    window, document, frames, timers, idle, preloaded, act, advance, pointer,
    active: () => document.querySelector('[role="group"] > button[tabindex="0"]'),
    counter: () => document.querySelector('[aria-live="polite"]').textContent,
    render: async element => act(async () => root.render(element)),
    mobile: async (data = items) => act(async () => root.render(React.createElement(load("GalleryMobileFan").default, { items: data }))),
    load,
  };
}

test("swipes reuse decoded card images and batch pointer movement into one frame", async t => {
  const h = harness(t);
  await h.mobile();
  assert.equal(h.document.querySelector("iframe"), null, "page load does not start a video player");
  const first = h.active();
  const nextImage = h.document.querySelector('img[alt="Project 2"]');
  const source = nextImage.previousElementSibling;
  const sourceSet = source.srcset;
  assert.equal(source.media, "(max-width: 639px)", "phone downloads are scoped to phone screens");
  assert.match(nextImage.src, /^data:image\//, "desktop uses an inline fallback for hidden phone images");
  assert.equal(nextImage.getAttribute("loading"), "eager", "the next image starts loading before a swipe");
  let geometryReads = 0;
  first.getBoundingClientRect = () => { geometryReads++; return { width: 296 }; };
  await h.act(async () => {
    h.pointer(first, "pointerdown", 300, 100);
    for (let x = 290; x >= 180; x -= 10) h.pointer(first, "pointermove", x, 101);
  });
  assert.equal(h.frames.size, 1);
  assert.equal(geometryReads, 1, "dragging reuses the width measured on pointer down");
  assert.equal(h.counter(), "1 / 10", "drag frames do not rerender navigation state");
  await h.act(async () => {
    const callbacks = [...h.frames.values()];
    h.frames.clear();
    callbacks.forEach(callback => callback());
  });
  assert.match(first.style.transform, /-120px/);
  await h.act(async () => {
    h.pointer(first, "pointerup", 180, 101);
    first.click();
  });
  assert.equal(h.document.querySelector("iframe"), null, "a swipe must not also play the video");
  await h.advance(280);
  assert.equal(h.counter(), "2 / 10");
  assert.equal(h.active().querySelector("img"), nextImage, "the promoted card keeps its image DOM node");
  assert.equal(source.srcset, sourceSet, "promotion does not request a different image size or quality");
  await h.act(async () => h.document.querySelector('[aria-label="Previous gallery image"]').click());
  await h.advance(280);
  assert.equal(h.counter(), "1 / 10");
});

test("vertical scrolling and secondary touches cannot navigate or accidentally play a card", async t => {
  const h = harness(t);
  await h.mobile();
  const card = h.active();
  await h.act(async () => {
    h.pointer(card, "pointerdown", 100, 100);
    h.pointer(card, "pointermove", 180, 280);
    h.pointer(card, "pointermove", 300, 300);
    h.pointer(card, "pointerup", 300, 300);
    card.click();
  });
  await h.advance(280);
  assert.equal(h.counter(), "1 / 10");
  assert.equal(h.frames.size, 0);
  assert.equal(h.document.querySelector("iframe"), null);
  await h.act(async () => {
    h.pointer(card, "pointerdown", 300, 100);
    h.pointer(card, "pointerdown", 250, 100, 2);
    h.pointer(card, "pointercancel", 250, 100, 2);
    h.pointer(card, "pointermove", 180, 100);
    h.pointer(card, "pointerup", 180, 100);
  });
  await h.advance(280);
  assert.equal(h.counter(), "2 / 10", "the primary swipe survives a secondary touch cancellation");
});

test("keyboard navigation keeps focus and reduced motion skips the swipe delay", async t => {
  const h = harness(t, { reducedMotion: true });
  await h.mobile();
  const original = h.active();
  original.focus();
  await h.act(async () => original.dispatchEvent(new h.window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })));
  assert.equal(h.counter(), "2 / 10");
  assert.equal(h.document.activeElement, h.active());
  assert.equal(h.document.querySelector('[aria-label="Next gallery image"]').disabled, false);
  await h.advance(0);
  await h.act(async () => h.active().dispatchEvent(new h.window.KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true })));
  assert.equal(h.counter(), "1 / 10");
  await h.advance(0);
});

test("the previous phone thumbnail is prepared at idle using the displayed image variant", async t => {
  const h = harness(t);
  await h.mobile();
  assert.equal(h.preloaded.length, 0);
  assert.equal(h.idle.size, 1);
  const callbacks = [...h.idle.values()];
  h.idle.clear();
  callbacks.forEach(callback => callback());
  assert.equal(h.preloaded.length, 1);
  const previous = h.preloaded[0];
  assert.match(previous.src, /project-10/);
  await h.act(async () => h.document.querySelector('[aria-label="Previous gallery image"]').click());
  await h.advance(280);
  assert.equal(h.active().querySelector("source").srcset, previous.srcset);
});

for (const [name, options] of [["desktop", { width: 1440 }], ["data saver", { saveData: true }]]) {
  test(`${name} does not prepare extra phone thumbnails`, async t => {
    const h = harness(t, options);
    await h.mobile();
    assert.equal(h.idle.size, 0);
    assert.equal(h.preloaded.length, 0);
  });
}

test("desktop clicks open the player immediately, show loading feedback, and restore focus on close", async t => {
  const h = harness(t, { width: 1440 });
  const Controller = h.load("GalleryDesktopInteractions").default;
  await h.render(React.createElement("section", { id: "dholera-progress-desktop-gallery" },
    React.createElement("a", { href: "#video", "data-gallery-id": 1, "data-gallery-src": items[0].src, "data-gallery-alt": items[0].alt, "data-gallery-link": items[0].link }, "Play"),
    React.createElement(Controller),
  ));
  const card = h.document.querySelector("a");
  assert.equal(h.document.querySelector("iframe"), null);
  const modifiedClick = new h.window.MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true });
  await h.act(async () => card.dispatchEvent(modifiedClick));
  assert.equal(modifiedClick.defaultPrevented, false, "modified clicks retain native link behavior");
  assert.equal(h.document.querySelector("iframe"), null);
  h.document.body.style.overflow = "clip";
  card.focus();
  await h.act(async () => card.click());
  const player = h.document.querySelector("iframe");
  assert.ok(player, "opening does not wait for another JavaScript download");
  assert.match(player.src, /\/embed\/jm3u-IbngnA\?autoplay=1/);
  assert.match(player.getAttribute("allow"), /autoplay/);
  assert.equal(player.getAttribute("loading"), "eager");
  assert.ok(h.document.querySelector('[role="status"]'));
  assert.equal(h.document.body.style.overflow, "hidden");
  await h.act(async () => player.dispatchEvent(new h.window.Event("load")));
  assert.equal(h.document.querySelector('[role="status"]'), null);
  assert.equal(h.document.querySelector('[role="dialog"]').getAttribute("aria-busy"), "false");
  await h.act(async () => h.document.dispatchEvent(new h.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  assert.equal(h.document.querySelector("iframe"), null, "closing removes the player and stops playback");
  assert.equal(h.document.body.style.overflow, "clip");
  assert.equal(h.document.activeElement, card);
});

test("a phone tap opens the player directly and photo cards retain their image preview", async t => {
  const h = harness(t);
  await h.mobile();
  await h.act(async () => h.active().click());
  assert.ok(h.document.querySelector("iframe"));
  await h.act(async () => h.document.querySelector('[aria-label="Close video"]').click());
  assert.equal(h.document.querySelector("iframe"), null);
  await h.mobile([{ ...items[0], link: null }]);
  await h.act(async () => h.active().click());
  assert.ok(h.document.querySelector('[role="dialog"]'));
  assert.equal(h.document.querySelector("iframe"), null);
  assert.ok(h.document.querySelector('[aria-label="Close media preview"]'));
});

test("unmounting in the middle of a drag clears queued work", async t => {
  const h = harness(t);
  await h.mobile();
  await h.act(async () => {
    h.pointer(h.active(), "pointerdown", 300, 100);
    h.pointer(h.active(), "pointermove", 200, 100);
  });
  assert.equal(h.frames.size, 1);
  await h.render(null);
  assert.equal(h.frames.size, 0);
  assert.equal(h.idle.size, 0);
});
