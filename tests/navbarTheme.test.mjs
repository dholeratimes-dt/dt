import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";

const require = createRequire(import.meta.url);
const React = require("react");
const { JSDOM } = require("jsdom");
const { transformSync } = require("next/dist/build/swc");
const { code } = transformSync(readFileSync(new URL("../src/app/(main)/components/Navbar.jsx", import.meta.url), "utf8"), {
  filename: "Navbar.jsx",
  jsc: { parser: { syntax: "ecmascript", jsx: true }, transform: { react: { runtime: "automatic" } }, target: "es2020" },
  module: { type: "commonjs" },
});

function load(window, document, overrides = {}) {
  const module = { exports: {} };
  const Icon = ({ size, children, ...props }) => React.createElement("svg", { ...props, width: size, height: size }, children);
  const mocks = {
    react: React,
    "react/jsx-runtime": require("react/jsx-runtime"),
    "next/image": ({ src, priority, ...props }) => React.createElement("img", { ...props, src }),
    "next/link": ({ prefetch, children, ...props }) => React.createElement("a", props, children),
    "next/navigation": { usePathname: () => "/" },
    "lucide-react": { ChevronDown: Icon, ChevronRight: Icon },
    "react-icons/fa": { FaWhatsapp: Icon },
    "@/assets/DTLOGO.png": "/logo.png",
    "@/lib/fbpixel": { trackPageView() {} },
    ...overrides,
  };
  vm.runInNewContext(`${code}\nmodule.exports.helpers = { resolveElementTheme, resolveDesktopElementTheme, isDesktopBackdropDark };`, {
    module, exports: module.exports, window, document, console, setTimeout, clearTimeout,
    requestAnimationFrame: callback => window.requestAnimationFrame(callback),
    cancelAnimationFrame: id => window.cancelAnimationFrame(id),
    require(name) { if (!(name in mocks)) throw new Error(name); return mocks[name]; },
  });
  return module.exports;
}

function backgroundEnvironment() {
  const styles = new Map();
  const element = (style = {}, parent = null, attributes = {}) => {
    const node = { tagName: "DIV", parentElement: parent,
      getAttribute: name => attributes[name] || null,
      closest: () => attributes["data-navbar-ui"] === "true" ? node : null,
    };
    styles.set(node, { backgroundColor: "rgba(0, 0, 0, 0)", backgroundImage: "none", opacity: "1", ...style });
    return node;
  };
  const html = element({ backgroundColor: "rgb(255, 255, 255)" });
  const document = { documentElement: html };
  const window = { innerWidth: 1440, innerHeight: 900, getComputedStyle: node => styles.get(node) };
  return { ...load(window, document).helpers, element, html, window, document };
}

test("desktop white text requires a very dark painted background, with transparent layers composed correctly", () => {
  const env = backgroundEnvironment();
  for (const [backgroundColor, expected] of [
    ["rgb(0, 0, 0)", "dark"],
    ["rgb(21, 31, 40)", "dark"],
    ["rgb(120, 120, 120)", "light"],
    ["rgb(255, 160, 0)", "light"],
    ["rgb(255, 255, 255)", "light"],
    ["rgba(0, 0, 0, 0.2)", "light"],
    ["rgba(0, 0, 0, 0.85)", "dark"],
  ]) assert.equal(env.resolveDesktopElementTheme(env.element({ backgroundColor }, env.html)), expected, backgroundColor);

  const black = env.element({ backgroundColor: "rgb(0, 0, 0)" }, env.html);
  assert.equal(env.resolveDesktopElementTheme(env.element({ backgroundColor: "rgba(255, 255, 255, 0.7)" }, black)), "light");
  assert.equal(env.resolveDesktopElementTheme(env.element({ backgroundColor: "rgb(0, 0, 0)", opacity: "0.2" }, env.html)), "light");
  const group = env.element({ opacity: "0.2" }, env.html);
  assert.equal(env.resolveDesktopElementTheme(env.element({ backgroundColor: "rgb(0, 0, 0)" }, group)), "light");
  assert.equal(env.resolveDesktopElementTheme(env.element({ backgroundImage: "linear-gradient(rgba(0,0,0,.95), rgba(0,0,0,.9))" }, env.html)), "dark");
  assert.equal(env.resolveDesktopElementTheme(env.element({ backgroundImage: "linear-gradient(rgba(0,0,0,.2), rgba(0,0,0,.1))" }, env.html)), "light");
});

test("desktop sampling stays inside the navbar and requires six of eight dark samples", () => {
  const env = backgroundEnvironment();
  const black = env.element({ backgroundColor: "rgb(0, 0, 0)" }, env.html);
  const white = env.element({ backgroundColor: "rgb(255, 255, 255)" }, env.html);
  const menu = env.element({}, null, { "data-navbar-ui": "true" });
  const header = { contains: element => element === header };
  for (const [darkCount, expected] of [[8, true], [6, true], [5, false], [1, false], [0, false]]) {
    let sampled = 0;
    env.document.elementsFromPoint = (x, y) => {
      assert.ok(y > 0 && y < 80, "the section below the navbar must not choose its text color");
      return [header, menu, sampled++ < darkCount ? black : white];
    };
    assert.equal(env.isDesktopBackdropDark(header, { top: 0, height: 80 }), expected);
    assert.equal(sampled, 8);
  }
});

test("the existing mobile color detector keeps its original gray and overlay behavior", () => {
  const env = backgroundEnvironment();
  for (const backgroundColor of ["rgb(120, 120, 120)", "rgba(0, 0, 0, 0.2)"]) {
    const node = env.element({ backgroundColor }, env.html);
    assert.equal(env.resolveElementTheme(node), "dark");
    assert.equal(env.resolveDesktopElementTheme(node), "light");
  }
});

test("mobile background sampling shares style reads only within the current frame", () => {
  const env = backgroundEnvironment();
  const parent = env.element({ backgroundColor: "rgb(255, 255, 255)" }, env.html);
  const children = [env.element({}, parent), env.element({}, parent)];
  const getStyle = env.window.getComputedStyle;
  const reads = new Map();
  env.window.getComputedStyle = (element) => {
    reads.set(element, (reads.get(element) || 0) + 1);
    return getStyle(element);
  };
  const frameStyles = new WeakMap();
  for (const element of children) assert.equal(env.resolveElementTheme(element, frameStyles), "light");
  assert.equal(reads.get(parent), 1, "shared ancestors are read once per animation frame");
  getStyle(parent).backgroundColor = "rgb(0, 0, 0)";
  assert.equal(env.resolveElementTheme(children[0], new WeakMap()), "dark", "the next frame must see the current background");
});

test("desktop colors follow scrolling and popup dismissal; dropdowns, mobile and tracking remain intact", async t => {
  const dom = new JSDOM('<body><div id="root"></div><main id="backdrop"></main></body>', { url: "https://www.dholeratimes.com" });
  const previous = Object.fromEntries(["window", "document", "IS_REACT_ACT_ENVIRONMENT"].map(key => [key, globalThis[key]]));
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  let width = 1440, scrollY = 0, sequence = 0, tracked = 0;
  const frames = new Map();
  Object.defineProperties(window, { innerWidth: { get: () => width }, scrollY: { get: () => scrollY } });
  window.requestAnimationFrame = callback => { frames.set(++sequence, callback); return sequence; };
  window.cancelAnimationFrame = id => frames.delete(id);
  window.matchMedia = () => ({ get matches() { return width >= 1280; }, addEventListener() {}, removeEventListener() {} });
  const backdrop = document.getElementById("backdrop");
  document.documentElement.style.backgroundColor = "white";
  backdrop.style.backgroundColor = "black";
  let popupOverlay = null;
  document.elementsFromPoint = () => popupOverlay ? [popupOverlay, backdrop] : [backdrop];
  const { default: Navbar } = load(window, document, { "@/lib/fbpixel": { trackPageView() { tracked++; } } });
  const root = require("react-dom/client").createRoot(document.getElementById("root"));
  t.after(async () => {
    await React.act(async () => root.unmount());
    Object.assign(globalThis, previous);
    dom.window.close();
  });
  await React.act(async () => root.render(React.createElement(Navbar)));
  document.querySelector("header").getBoundingClientRect = () => ({ top: 0, height: 80, bottom: 80 });
  const homeLink = () => document.querySelector('nav[aria-label="Main navigation"] a[href="/"]');
  const hasColor = color => homeLink().className.split(/\s+/).includes(`text-${color}`);
  async function flush() {
    await React.act(async () => {
      while (frames.size) { const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback()); }
    });
  }
  async function scrollTo(y, color) {
    scrollY = y;
    backdrop.style.backgroundColor = color;
    await React.act(async () => window.dispatchEvent(new window.Event("scroll")));
    assert.ok(frames.size <= 1, "scroll detection remains throttled to one animation frame");
    await flush();
  }
  assert.ok(hasColor("black"), "initial top-of-page behavior stays black");
  await scrollTo(200, "black");
  assert.ok(hasColor("white"));
  await scrollTo(250, "rgb(120,120,120)");
  assert.ok(hasColor("black"));
  assert.ok(document.querySelector("header").className.includes("border-white/10"), "the existing header theme stays independent");
  await scrollTo(300, "rgba(0,0,0,.2)");
  assert.ok(hasColor("black"));
  await scrollTo(350, "black");
  assert.ok(hasColor("white"));
  await scrollTo(0, "black");
  assert.ok(hasColor("black"));

  const openPopup = async () => {
    await React.act(async () => {
      popupOverlay = document.createElement("div");
      popupOverlay.style.backgroundColor = "rgba(0,0,0,.7)";
      popupOverlay.innerHTML = '<div role="dialog" aria-modal="true">Common callback popup</div>';
      document.body.append(popupOverlay);
      document.body.style.overflow = "hidden";
      await Promise.resolve();
    });
  };
  const closePopup = async () => {
    // Scroll unlock happens before AnimatePresence finishes its exit.
    document.body.style.overflow = "";
    await flush();
    await React.act(async () => {
      popupOverlay.remove();
      popupOverlay = null;
      await Promise.resolve();
    });
    await flush();
  };

  await scrollTo(400, "black");
  await openPopup();
  backdrop.style.backgroundColor = "white";
  await React.act(async () => window.dispatchEvent(new window.Event("scroll")));
  await flush();
  assert.ok(hasColor("white"), "keep the last page theme while the modal is still present");
  await closePopup();
  assert.ok(hasColor("black"), "dismissal restores black over the light page without another scroll");

  await openPopup();
  await React.act(async () => window.dispatchEvent(new window.Event("scroll")));
  await flush();
  assert.ok(hasColor("black"), "the 70% black popup overlay must not select white navigation text");
  backdrop.style.backgroundColor = "black";
  await closePopup();
  assert.ok(hasColor("white"), "dismissal still selects white when the actual page is dark");

  const more = [...document.querySelectorAll("nav button")].find(button => button.textContent.includes("More"));
  await React.act(async () => more.click());
  assert.equal(more.getAttribute("aria-expanded"), "true");
  await React.act(async () => more.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  assert.equal(more.getAttribute("aria-expanded"), "false");
  width = 390;
  await scrollTo(200, "rgb(120,120,120)");
  const mobile = document.querySelector('button[aria-label="Open navigation"]');
  assert.ok(mobile.className.split(/\s+/).includes("text-white"), "mobile retains the original detector");
  await React.act(async () => mobile.click());
  await flush();
  assert.equal(mobile.getAttribute("aria-expanded"), "true");
  assert.ok(document.body.classList.contains("overflow-hidden"));
  assert.equal(tracked, 0, "scroll/color changes must not generate extra page-view events");
});
