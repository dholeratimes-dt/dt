import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const React = require("react");
const { JSDOM } = require("jsdom");
const { transformSync } = require("next/dist/build/swc");

function load(path, globals = {}, overrides = {}) {
  const compiled = transformSync(readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8"), {
    filename: path,
    jsc: {
      parser: { syntax: "ecmascript", jsx: true },
      transform: { react: { runtime: "automatic" } },
      target: "es2020",
    },
    module: { type: "commonjs" },
  }).code;
  const compiledModule = { exports: {} };
  vm.runInNewContext(compiled, {
    module: compiledModule, exports: compiledModule.exports,
    require: (name) => overrides[name] || require(name),
    ...globals,
  });
  return compiledModule.exports;
}

test("page-view tracking reuses GTM's pixel SDK and is safe before it is available", () => {
  const calls = [];
  const window = {};
  const pixel = load("lib/fbpixel.js", { window }, {
    "react-facebook-pixel": () => assert.fail("The wrapper must not be downloaded for page views"),
  });
  assert.doesNotThrow(() => pixel.trackPageView());
  window.fbq = (...args) => calls.push(args);
  pixel.trackPageView();
  assert.deepEqual(calls, [["track", "PageView"]]);
  assert.doesNotThrow(() => load("lib/fbpixel.js").trackPageView());
});

test("carousel waits for post-layout sizing and reuses geometry during scrolling", async () => {
  const dom = new JSDOM('<body><div id="root"></div></body>', { url: "https://example.com" });
  const previous = Object.fromEntries(["window", "document", "IS_REACT_ACT_ENVIRONMENT"].map((key) => [key, globalThis[key]]));
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const frames = new Map();
  let nextFrame = 0;
  dom.window.requestAnimationFrame = (callback) => { frames.set(++nextFrame, callback); return nextFrame; };
  dom.window.cancelAnimationFrame = (id) => frames.delete(id);
  let observer;
  let disconnected = false;
  class ResizeObserver {
    constructor(callback) { observer = callback; }
    observe() {}
    disconnect() { disconnected = true; }
  }
  const icon = () => React.createElement("svg");
  const Carousel = load("app/(main)/components/LatestBlogCrousel.jsx", {
    window: dom.window, ResizeObserver,
  }, { "lucide-react": { ChevronLeft: icon, ChevronRight: icon } }).default;
  const { createRoot } = require("react-dom/client");
  const root = createRoot(document.getElementById("root"));
  const flush = async () => React.act(async () => {
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach((callback) => callback());
  });
  try {
    await React.act(async () => root.render(React.createElement(Carousel, {},
      ...Array.from({ length: 4 }, (_, key) => React.createElement("article", { key, "data-related-blog-card": true })),
    )));
    assert.equal(frames.size, 0, "Mount must not schedule a synchronous layout measurement");
    const slider = document.querySelector('[role="region"]');
    const card = slider.firstElementChild;
    slider.style.columnGap = "16px";
    let geometryReads = 0;
    Object.defineProperties(slider, {
      scrollWidth: { get() { geometryReads++; return 1200; } },
      clientWidth: { get() { geometryReads++; return 350; } },
    });
    card.getBoundingClientRect = () => assert.fail("Card bounds must come from ResizeObserver");
    Object.defineProperty(card, "offsetWidth", { get() { assert.fail("Use the supplied fractional border-box width"); } });
    slider.scrollBy = ({ left }) => {
      slider.scrollLeft += left;
      slider.dispatchEvent(new dom.window.Event("scroll"));
    };
    observer([{ target: card, borderBoxSize: [{ inlineSize: 270.5 }] }]);
    await flush();
    assert.equal(geometryReads, 2);
    const next = document.querySelector('[aria-label="Next update"]');
    assert.equal(next.disabled, false);
    await React.act(async () => next.click());
    await flush();
    assert.equal(slider.scrollLeft, 286.5);
    assert.equal(geometryReads, 2, "Scrolling and clicking must reuse cached dimensions");
    assert.equal(document.querySelector('[aria-label="Previous update"]').disabled, false);

    observer([{ target: card, borderBoxSize: [{ inlineSize: 300.25 }] }]);
    await flush();
    await React.act(async () => next.click());
    await flush();
    assert.equal(slider.scrollLeft, 602.75, "Responsive sizing must refresh the cached step");
    assert.equal(geometryReads, 4);
  } finally {
    await React.act(async () => root.unmount());
    assert.equal(disconnected, true);
    assert.equal(frames.size, 0);
    Object.assign(globalThis, previous);
    dom.window.close();
  }
});
