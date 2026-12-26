import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const React = require("react");
const { JSDOM } = require("jsdom");
const { transformSync } = require("next/dist/build/swc");
const base = new URL("../src/", import.meta.url);

function compile(path) {
  return transformSync(readFileSync(new URL(path, base), "utf8"), {
    filename: path,
    jsc: {
      parser: { syntax: "ecmascript", jsx: true },
      transform: { react: { runtime: "automatic" } },
      target: "es2020",
    },
    module: { type: "commonjs" },
  }).code;
}

function apiHarness(env = {}, options = {}) {
  const calls = [];
  const compiledModule = { exports: {} };
  vm.runInNewContext(compile("app/(main)/api/submit-form/route.js"), {
    module: compiledModule, exports: compiledModule.exports,
    process: { env: {
      SITE_KEY: "public-site-key",
      RECAPTCHA_SECRET_KEY: "private-captcha-secret",
      TELECRM_API_KEY: "private-crm-key",
      ...env,
    } },
    console: { error() {} },
    URLSearchParams, AbortSignal,
    require: () => ({ NextResponse: { json: Response.json } }),
    fetch: async (url, init) => {
      calls.push({ url, init });
      if (url.includes("siteverify")) {
        if (options.offline) throw new Error("offline");
        return Response.json({ success: options.verified !== false });
      }
      return new Response(options.crmBody ?? "OK", { status: options.crmStatus ?? 200 });
    },
  });
  return {
    ...compiledModule.exports, calls,
    post: (payload = {}) => compiledModule.exports.POST(new Request("https://example.com/api/submit-form", {
      method: "POST",
      body: JSON.stringify({
        fields: { name: " Test Person ", phone: "+91 99999 99999", email: "test@example.com" },
        source: "Dholera Times Website",
        tags: ["Website Lead"],
        ...payload,
      }),
    })),
  };
}

test("configuration supports the deployed SITE_KEY name and exposes no secrets", async () => {
  const api = apiHarness();
  const response = await api.GET();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { siteKey: "public-site-key" });
  assert.equal(response.headers.get("cache-control"), "no-store");
  const preferred = apiHarness({ NEXT_PUBLIC_RECAPTCHA_SITE_KEY: "public-override" });
  assert.equal((await (await preferred.GET()).json()).siteKey, "public-override");
  assert.equal((await apiHarness({ SITE_KEY: "" }).GET()).status, 503);
});

test("verified submissions use server credentials and retain lead fields and tags", async () => {
  const api = apiHarness({}, { crmBody: "" });
  const response = await api.post({ recaptchaToken: "valid-token" });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).success, true);
  assert.equal(api.calls.length, 2);
  assert.equal(api.calls[0].init.body.get("response"), "valid-token");
  assert.equal(api.calls[0].init.body.get("secret"), "private-captcha-secret");
  assert.equal(api.calls[1].init.headers.Authorization, "Bearer private-crm-key");
  const payload = JSON.parse(api.calls[1].init.body);
  assert.equal(payload.fields.name, "Test Person");
  assert.equal(payload.fields.phone, "919999999999");
  assert.equal(payload.fields.email, "test@example.com");
  assert.equal(payload.source, "Dholera Times Website");
  assert.deepEqual(payload.tags, ["Website Lead"]);
  assert.equal("recaptchaToken" in payload, false);
});

test("empty, rejected, or unavailable CAPTCHA never creates a CRM lead", async () => {
  for (const token of ["", null, 12]) {
    const api = apiHarness();
    assert.equal((await api.post({ recaptchaToken: token })).status, 400);
    assert.equal(api.calls.length, 0);
  }
  const rejected = apiHarness({}, { verified: false });
  assert.equal((await rejected.post({ recaptchaToken: "expired" })).status, 400);
  assert.equal(rejected.calls.length, 1);
  const offline = apiHarness({}, { offline: true });
  assert.equal((await offline.post({ recaptchaToken: "token" })).status, 503);
  assert.equal(offline.calls.length, 1);
  const missingSecret = apiHarness({ RECAPTCHA_SECRET_KEY: "" });
  assert.equal((await missingSecret.post({ recaptchaToken: "token" })).status, 503);
  assert.equal(missingSecret.calls.length, 0);
});

test("existing forms without CAPTCHA keep their API contract and CRM errors remain failures", async () => {
  const api = apiHarness();
  assert.equal((await api.post()).status, 200);
  assert.equal(api.calls.length, 1);
  assert.ok(api.calls[0].url.includes("telecrm"));
  const failed = apiHarness({}, { crmStatus: 500 });
  assert.equal((await failed.post({ recaptchaToken: "valid" })).status, 502);
});

const tick = () => new Promise((resolve) => setImmediate(resolve));

function uiHarness({ deferPaint = false } = {}) {
  const dom = new JSDOM('<body><div id="root"></div><button data-open-dholera-popup>Open</button></body>', {
    url: "https://www.dholeratimes.com/contact/inquiry?gad_source=test",
  });
  Object.assign(globalThis, {
    window: dom.window, document: dom.window.document,
    Element: dom.window.Element, HTMLElement: dom.window.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  const { createRoot } = require("react-dom/client");
  const root = createRoot(document.getElementById("root"));
  const cache = new Map();
  const calls = [];
  const widgets = [];
  const resets = [];
  const paintCallbacks = [];
  let respond = () => Response.json({ success: true });
  let configure = () => Response.json({ siteKey: "public-site-key" });
  let pathname = "/contact/inquiry";
  const api = {
    ready: (fn) => fn(),
    render: (element, options) => {
      const id = widgets.length;
      widgets.push({ element, options });
      element.innerHTML = '<div data-mock-captcha>Verify</div>';
      return id;
    },
    reset: (id) => { assert.equal(typeof id, "number"); resets.push(id); },
    execute: () => assert.fail("Checkbox widgets must not call execute()"),
  };
  window.grecaptcha = api;
  const motion = new Proxy({}, { get: (target, tag) => {
    target[tag] ||= React.forwardRef(function Motion(props, ref) {
      const { initial, animate, exit, transition, whileHover, whileTap, variants, ...rest } = props;
      return React.createElement(tag, { ...rest, ref });
    });
    return target[tag];
  } });

  function load(path) {
    if (cache.has(path)) return cache.get(path).exports;
    const compiledModule = { exports: {} };
    cache.set(path, compiledModule);
    vm.runInNewContext(compile(path), {
      module: compiledModule, exports: compiledModule.exports,
      window, document, Element, HTMLElement, URLSearchParams, AbortSignal,
      requestAnimationFrame: (callback) => deferPaint
        ? paintCallbacks.push(callback)
        : setImmediate(callback),
      cancelAnimationFrame: clearImmediate,
      localStorage: window.localStorage,
      console,
      setTimeout: (...args) => { const timer = setTimeout(...args); timer.unref(); return timer; },
      clearTimeout, setInterval, clearInterval,
      fetch: async (url, init) => {
        calls.push({ url, init });
        return init?.method === "POST" ? respond(url, init) : configure();
      },
      require: (name) => {
        if (name.startsWith("@/")) {
          const path = name.slice(2);
          return load(existsSync(new URL(`${path}.js`, base)) ? `${path}.js` : `${path}.jsx`);
        }
        if (name === "./popupTriggers") return load("app/(main)/components/home2/popupTriggers.js");
        if (name === "./PopUpForm") return load("app/(main)/components/home2/PopUpForm.jsx");
        if (name === "next/dynamic") return (loader) => {
          const Popup = React.lazy(loader);
          return (props) => React.createElement(React.Suspense, { fallback: null }, React.createElement(Popup, props));
        };
        if (name === "framer-motion") return { motion, AnimatePresence: ({ children }) => children };
        if (name === "lucide-react") return new Proxy({}, {
          get: () => (props) => React.createElement("svg", props),
        });
        if (name === "next/navigation") return { usePathname: () => pathname };
        if (name === "next/link") return { default: (props) => React.createElement("a", props) };
        if (name === "../../dholera-sir/LeadForm") return { default: () => null };
        return require(name);
      },
    });
    return compiledModule.exports;
  }

  return {
    dom, calls, widgets, resets, api, load,
    async paint() {
      await React.act(async () => {
        paintCallbacks.splice(0).forEach((callback) => callback());
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
    },
    respondWith: (fn) => { respond = fn; },
    configureWith: (fn) => { configure = fn; },
    setPath: (value) => { pathname = value; },
    async render(element) {
      await React.act(async () => { root.render(element); await tick(); });
    },
    async mount(...paths) {
      await React.act(async () => {
        root.render(React.createElement(React.Fragment, null, ...paths.map((entry) => {
          const { path, props } = typeof entry === "string" ? { path: entry } : entry;
          return React.createElement(load(path).default, { key: path, initiallyOpen: true, ...props });
        })));
        await tick();
      });
    },
    async fill(form, values) {
      await React.act(async () => {
        for (const [name, value] of Object.entries(values)) {
          const input = form.querySelector(`[name="${name}"]`);
          Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, value);
          input.dispatchEvent(new window.Event("input", { bubbles: true }));
        }
      });
    },
    async submit(form) {
      await React.act(async () => {
        form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
        await tick();
        // Verification yields until after the submitting state can paint.
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
    },
    async complete(id, token = `token-${id}`) {
      await React.act(async () => { widgets[id].options.callback(token); await tick(); });
    },
    async close() {
      await React.act(async () => root.unmount());
      dom.window.close();
    },
  };
}

const popup = "app/(main)/components/home2/PopUpForm.jsx";
const sidebar = "app/(main)/dholera-updates/latest-updates/Sidebar.jsx";
const contact = "app/(main)/components/NewContactForm.jsx";
const posts = (ui) => ui.calls.filter(({ init }) => init?.method === "POST");

test("opening and editing forms does not load CAPTCHA; valid submit paints before verification", async () => {
  const ui = uiHarness({ deferPaint: true });
  try {
    await ui.mount(popup, sidebar, contact);
    const form = document.querySelector("#common-popup-callback-btn").form;
    await ui.fill(form, { fullName: "Test Person", mobileNumber: "9999999999" });
    assert.equal(ui.calls.length, 0, "typing must not start configuration or CAPTCHA requests");
    assert.equal(ui.widgets.length, 0);
    await ui.submit(form);
    assert.equal(form.querySelector('[type="submit"]').disabled, true, "show immediate submitting feedback");
    assert.equal(ui.calls.length, 0, "verification waits until after feedback can paint");
    await ui.paint();
    assert.equal(ui.widgets.length, 1, "a valid submission still requires CAPTCHA");
    assert.equal(posts(ui).length, 0, "no lead is sent without successful verification");
    await ui.complete(0);
    assert.equal(posts(ui).length, 1);
  } finally { await ui.close(); }
});

test("closing the popup before verification paints cancels without downloading CAPTCHA or sending a lead", async () => {
  const ui = uiHarness({ deferPaint: true });
  try {
    await ui.mount(popup);
    const form = document.querySelector("#common-popup-callback-btn").form;
    await ui.fill(form, { fullName: "Cancel Person", mobileNumber: "9999999999" });
    await ui.submit(form);
    await React.act(async () => document.querySelector('[aria-label="Close popup"]').click());
    await ui.paint();
    assert.equal(ui.calls.length, 0);
    assert.equal(ui.widgets.length, 0);
    assert.equal(posts(ui).length, 0);
    assert.equal(document.querySelector("#common-popup-callback-btn"), null);
  } finally { await ui.close(); }
});

test("phone inputs keep only ten digits for typing, autofill, and formatted pastes", async () => {
  const ui = uiHarness();
  try {
    const PhoneInput = ui.load("app/(main)/components/PhoneInput.jsx").default;
    const inputRef = React.createRef();
    function PhoneFixture() {
      const [value, setValue] = React.useState("");
      return React.createElement("form", {},
        React.createElement(PhoneInput, {
          ref: inputRef, name: "phone", value, required: true,
          onChange: (event) => setValue(event.target.value),
          // Shared constraints must override legacy call-site settings.
          maxLength: 15, type: "number", inputMode: "tel",
        }),
        React.createElement("output", {}, value),
      );
    }
    await ui.render(React.createElement(PhoneFixture));
    const input = document.querySelector("input");
    const form = input.form;
    assert.equal(inputRef.current, input);
    assert.equal(input.type, "tel");
    assert.equal(input.inputMode, "numeric");
    assert.equal(input.maxLength, 10);
    assert.equal(input.minLength, 10);
    assert.equal(input.pattern, "[0-9]{10}");
    for (const [typed, expected] of [
      ["123456789012345", "1234567890"],
      ["abc98-765 43210", "9876543210"],
      ["0001234567", "0001234567"],
      ["98765", "98765"],
    ]) {
      await ui.fill(form, { phone: typed });
      assert.equal(input.value, expected);
      assert.equal(document.querySelector("output").textContent, expected);
      assert.equal(input.checkValidity(), expected.length === 10);
    }
    const paste = async (text) => {
      const event = new window.Event("paste", { bubbles: true, cancelable: true });
      Object.defineProperty(event, "clipboardData", { value: { getData: () => text } });
      await React.act(async () => { input.dispatchEvent(event); await tick(); });
    };
    await ui.fill(form, { phone: "" });
    await paste("98765 43210");
    assert.equal(input.value, "9876543210");
    assert.equal(document.querySelector("output").textContent, "9876543210");
    input.setSelectionRange(2, 5);
    await paste("111111");
    assert.equal(input.value, "9811143210", "Paste replaces the selection without losing the suffix");
    assert.equal(document.querySelector("output").textContent, "9811143210");
    input.setSelectionRange(10, 10);
    await paste("99999");
    assert.equal(input.value, "9811143210");
    await ui.fill(form, { phone: "" });
    await paste("12345678901234567890");
    assert.equal(input.value, "1234567890");
    assert.equal(input.checkValidity(), true);
  } finally { await ui.close(); }
});

test("news success popup escapes its sidebar and closes without changing submission behavior", async () => {
  const ui = uiHarness();
  try {
    await ui.mount(sidebar);
    const form = document.querySelector("#dholera-news-advisor-btn").form;
    await ui.fill(form, { fullName: "News Reader", phone: "9999999999" });
    await ui.submit(form);
    await ui.complete(0);
    assert.equal(posts(ui).length, 1);
    assert.equal(JSON.parse(posts(ui)[0].init.body).fields.phone, "9999999999");
    const dialog = document.querySelector('[aria-labelledby="success-popup-title"]');
    assert.ok(dialog);
    assert.equal(dialog.getAttribute("aria-modal"), "true");
    assert.equal(document.getElementById("root").contains(dialog), false);
    assert.equal(dialog.parentElement.parentElement, document.body);
    assert.equal(document.body.style.overflow, "hidden");
    await React.act(async () => dialog.querySelector("button").click());
    assert.equal(document.querySelector('[aria-labelledby="success-popup-title"]'), null);
    assert.equal(document.body.style.overflow, "");
    assert.equal(posts(ui).length, 1);
    assert.equal(form.querySelector('[name="fullName"]').value, "");
  } finally { await ui.close(); }
});

test("all three forms can submit on one page without sharing widgets or sending duplicate leads", async () => {
  const ui = uiHarness();
  try {
    await ui.mount(popup, sidebar, contact);
    const popupForm = document.querySelector("#common-popup-callback-btn").form;
    const sidebarForm = document.querySelector("#dholera-news-advisor-btn").form;
    const contactForm = document.querySelector("#contact-us-send-enquiry").form;
    await ui.fill(popupForm, { fullName: "Popup Person", mobileNumber: "9999999999" });
    await ui.fill(sidebarForm, { fullName: "Sidebar Person", phone: "8888888888" });
    await ui.fill(contactForm, { fullName: "Contact Person", phone: "7777777777", email: "person@example.com" });
    for (const form of [popupForm, sidebarForm, contactForm]) await ui.submit(form);
    await ui.submit(popupForm);
    assert.equal(ui.calls.filter(({ init }) => init?.method !== "POST").length, 1);
    assert.equal(ui.widgets.length, 3);
    assert.equal(posts(ui).length, 0);
    await ui.complete(1);
    assert.equal(posts(ui).length, 1);
    assert.equal(JSON.parse(posts(ui)[0].init.body).fields.name, "Sidebar Person");
    await ui.complete(0);
    await ui.complete(2);
    assert.equal(posts(ui).length, 3);
    const enquiry = JSON.parse(posts(ui)[2].init.body);
    assert.equal(enquiry.fields.phone, "7777777777");
    assert.equal(enquiry.fields.email, "person@example.com");
    assert.equal(enquiry.fields.source, "Dholera Times Google Ads");
    assert.deepEqual(ui.resets, [1, 0, 2]);
    assert.equal(window.dataLayer[0].event, "lead_form");
    assert.equal(contactForm.querySelector('[name="fullName"]').value, "");
  } finally { await ui.close(); }
});

test("verification and API errors preserve inputs, release the button, and allow retry with widget ID zero", async () => {
  const ui = uiHarness();
  try {
    await ui.mount(contact);
    const button = document.querySelector("#contact-us-send-enquiry");
    const form = button.form;
    await ui.fill(form, { fullName: "Retry Person", phone: "9999999999" });
    await ui.submit(form);
    await React.act(async () => { ui.widgets[0].options["error-callback"](); await tick(); });
    assert.equal(button.disabled, false);
    assert.equal(form.querySelector('[name="fullName"]').value, "Retry Person");
    assert.equal(posts(ui).length, 0);
    ui.respondWith(() => Response.json({ error: "Please retry" }, { status: 502 }));
    await ui.submit(form);
    await ui.complete(0);
    assert.equal(button.disabled, false);
    assert.match(document.querySelector('[role="alert"]').textContent, /Please retry/);
    ui.respondWith(() => Response.json({ success: true }));
    await ui.submit(form);
    await ui.complete(0, "fresh-token");
    assert.equal(ui.widgets.length, 1);
    assert.equal(posts(ui).length, 2);
    assert.equal(window.localStorage.getItem("formSubmissionCount"), "1");
  } finally { await ui.close(); }
});

test("closing and reopening the common popup cancels verification and creates a fresh widget", async () => {
  const ui = uiHarness();
  try {
    await ui.mount(popup);
    let form = document.querySelector("#common-popup-callback-btn").form;
    await ui.fill(form, { fullName: "Popup Person", mobileNumber: "9999999999" });
    await ui.submit(form);
    await React.act(async () => { document.querySelector('[aria-label="Close popup"]').click(); await tick(); });
    await ui.complete(0, "late-token");
    assert.equal(posts(ui).length, 0);
    await React.act(async () => { document.querySelector('[data-open-dholera-popup]').click(); await tick(); });
    form = document.querySelector("#common-popup-callback-btn").form;
    await ui.submit(form);
    assert.equal(ui.widgets.length, 2);
    await ui.complete(0, "old-widget-token");
    assert.equal(posts(ui).length, 0);
    await ui.complete(1, "new-widget-token");
    assert.equal(posts(ui).length, 1);
    assert.equal(JSON.parse(posts(ui)[0].init.body).recaptchaToken, "new-widget-token");
  } finally { await ui.close(); }
});

test("script loading is shared, waits for render(), and can retry after a network failure", async () => {
  const ui = uiHarness();
  try {
    delete window.grecaptcha;
    const loader = ui.load("lib/recaptchaClient.js").loadRecaptcha;
    const first = loader();
    const second = loader();
    const firstFailed = assert.rejects(first, /could not load/);
    const secondFailed = assert.rejects(second, /could not load/);
    await tick();
    assert.equal(document.querySelectorAll('script[src*="/recaptcha/api.js"]').length, 1);
    document.querySelector("script").dispatchEvent(new window.Event("error"));
    await Promise.all([firstFailed, secondFailed]);
    let settled = false;
    const retry = loader().then((result) => { settled = true; return result; });
    await tick();
    document.querySelector("script").dispatchEvent(new window.Event("load"));
    await tick();
    assert.equal(settled, false);
    window.grecaptcha = ui.api;
    assert.equal((await retry).api, ui.api);
  } finally { await ui.close(); }
});

test("configuration failures can retry without refreshing the page", async () => {
  const ui = uiHarness();
  try {
    ui.configureWith(() => Response.json({ error: "Temporarily unavailable" }, { status: 503 }));
    const loader = ui.load("lib/recaptchaClient.js").loadRecaptcha;
    await assert.rejects(loader(), /Temporarily unavailable/);
    ui.configureWith(() => Response.json({ siteKey: "restored-public-key" }));
    assert.equal((await loader()).siteKey, "restored-public-key");
    assert.equal(ui.calls.length, 2);
  } finally { await ui.close(); }
});

test("callback popup opens at 30% on fresh page visits and supports manual reopening", async () => {
  const ui = uiHarness();
  const closedPopup = { path: "app/(main)/components/home2/DeferredPopupForm.jsx" };
  const isOpen = () => Boolean(document.querySelector("#common-popup-callback-btn"));
  const scroll = async (offset) => {
    await React.act(async () => {
      window.pageYOffset = offset;
      window.scrollY = offset;
      window.dispatchEvent(new window.Event("scroll"));
      await tick();
    });
  };
  try {
    ui.setPath("/about");
    await ui.mount(closedPopup);
    Object.defineProperty(document.documentElement, "scrollHeight", { value: 2000 });
    Object.defineProperty(document.documentElement, "clientHeight", { value: 1000 });
    window.innerHeight = 1000;
    await scroll(299);
    assert.equal(isOpen(), false);
    await scroll(300);
    assert.equal(isOpen(), true);
    assert.match(document.querySelector("#dholera-popup-heading").textContent, /Invest in Dholera with Expert Guidance/);
    assert.equal(document.querySelectorAll('[role="dialog"]').length, 1);
    await React.act(async () => document.querySelector('[aria-label="Close popup"]').click());
    await scroll(600);
    assert.equal(isOpen(), false);
    ui.setPath("/dholera-sir");
    await ui.mount(closedPopup);
    await scroll(300);
    assert.equal(isOpen(), true);
    ui.setPath("/contact/inquiry");
    await ui.mount(closedPopup);
    await scroll(299);
    assert.equal(isOpen(), false);
    await scroll(300);
    assert.equal(isOpen(), true);
    await React.act(async () => document.querySelector('[aria-label="Close popup"]').click());
    await React.act(async () => document.querySelector('[data-open-dholera-popup]').click());
    assert.equal(isOpen(), true);
    for (const pathname of ["/dholera-updates/blogs", "/dholera-updates/blogs/example", "/dholera-residential-plots/example", "/about"]) {
      ui.setPath(pathname);
      await ui.mount(closedPopup);
      assert.equal(isOpen(), false, pathname);
      assert.notEqual(document.body.style.overflow, "hidden", pathname);
      await scroll(299);
      assert.equal(isOpen(), false, pathname);
      await scroll(300);
      assert.equal(isOpen(), true, pathname);
      assert.equal(document.querySelectorAll('[role="dialog"]').length, 1, pathname);
    }
  } finally { await ui.close(); }
});

test("reading content suppresses automatic popup reopening on its originating listing", async (t) => {
  for (const [listing, article] of [
    ["/dholera-updates/blogs", "/dholera-updates/blogs/example"],
    ["/dholera-updates/blogs", "/legal-document/example"],
    ["/dholera-updates/latest-updates", "/dholera-updates/latest-updates/example"],
    ["/legal-document", "/legal-document/example"],
  ]) {
    for (const firstPopupShown of [false, true]) {
      await t.test(`${listing} to ${article}, first popup ${firstPopupShown ? "shown" : "not shown"}`, async () => {
        const ui = uiHarness();
        const closedPopup = { path: "app/(main)/components/home2/DeferredPopupForm.jsx" };
        const isOpen = () => Boolean(document.querySelector("#common-popup-callback-btn"));
        const navigate = async (path) => { ui.setPath(path); await ui.mount(closedPopup); };
        const scroll = async (offset) => {
          await React.act(async () => {
            window.pageYOffset = offset;
            window.scrollY = offset;
            window.dispatchEvent(new window.Event("scroll"));
            await tick();
          });
        };
        const dismiss = async () => {
          await React.act(async () => document.querySelector('[aria-label="Close popup"]').click());
        };
        try {
          Object.defineProperty(document.documentElement, "scrollHeight", { value: 2000 });
          Object.defineProperty(document.documentElement, "clientHeight", { value: 1000 });
          window.innerHeight = 1000;
          await navigate(listing);
          await scroll(firstPopupShown ? 300 : 299);
          assert.equal(isOpen(), firstPopupShown, "first listing visit keeps the 30% trigger");
          if (firstPopupShown) await dismiss();

          await navigate(article);
          await scroll(300);
          assert.equal(isOpen(), true, "article pages retain their automatic popup");

          await navigate(listing);
          assert.equal(isOpen(), false, "returning clears the article popup");
          assert.notEqual(document.body.style.overflow, "hidden", "returning unlocks scrolling");
          await scroll(600);
          await scroll(900);
          assert.equal(isOpen(), false, "restored scroll and further scrolling cannot reopen it");

          await React.act(async () => document.querySelector('[data-open-dholera-popup]').click());
          assert.equal(isOpen(), true, "manual buttons remain available on the listing");
          await dismiss();
          await scroll(900);
          assert.equal(isOpen(), false);

          await navigate("/about");
          await scroll(300);
          assert.equal(isOpen(), true, "other pages retain their normal trigger");
          await navigate(listing === "/legal-document" ? "/dholera-updates/blogs" : "/legal-document");
          await scroll(300);
          assert.equal(isOpen(), true, "other listings keep their first-visit popup");
          await navigate(listing);
          await scroll(600);
          assert.equal(isOpen(), false, "the listing stays quiet during continued browsing");

          // Blogs can link to documents that use a different route family.
          await navigate("/legal-document/another-example");
          await scroll(300);
          assert.equal(isOpen(), true);
          await navigate(listing);
          await scroll(600);
          assert.equal(isOpen(), false, "repeated reading and returns stay quiet");
        } finally { await ui.close(); }
      });
    }
  }
});

test("expired CAPTCHA releases the form and invalid phone numbers never start verification", async () => {
  const ui = uiHarness();
  try {
    await ui.mount(contact);
    const button = document.querySelector("#contact-us-send-enquiry");
    const form = button.form;
    await ui.fill(form, { fullName: "Test Person", phone: "123" });
    await ui.submit(form);
    assert.equal(ui.widgets.length, 0);
    assert.equal(posts(ui).length, 0);
    await ui.fill(form, { phone: "9999999999" });
    await ui.submit(form);
    await React.act(async () => { ui.widgets[0].options["expired-callback"](); await tick(); });
    assert.equal(button.disabled, false);
    assert.match(document.querySelector('[role="alert"]').textContent, /expired/);
    assert.equal(posts(ui).length, 0);
  } finally { await ui.close(); }
});
