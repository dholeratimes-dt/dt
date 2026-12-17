import { siteRedirectRules } from "./redirectRules.mjs";

const ORIGIN = "https://www.dholeratimes.com";
const HOSTS = new Set(["www.dholeratimes.com", "dholeratimes.com"]);
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

// A case-only next.config redirect also matches the lowercase destination.
// Handle these aliases with an exact comparison instead.
export const canonicalCasePaths = [
  "/dholera-updates/blogs/dholera-plot-price",
  "/dholera-updates/blogs/important-tips-for-buying-plots-in-dholera-smart-city",
  "/dholera-updates/blogs/dholera-sir-property-guide-buy-plot-in-dholera",
];

function internalUrl(value) {
  if (typeof value !== "string" || !/^(\/|https?:\/\/)/i.test(value.trim())) return null;
  try {
    const url = new URL(value.trim(), ORIGIN);
    return ["http:", "https:"].includes(url.protocol) && HOSTS.has(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

const pathKey = (path) => path.replace(/\/+$/, "").toLowerCase() || "/";
const hrefOf = (url) => `${url.pathname}${url.search}${url.hash}`;

function prepareRule(rule) {
  const source = internalUrl(rule?.source);
  const destination = internalUrl(rule?.destination);
  if (!source || !destination || source.search || source.hash) return null;
  const wildcard = source.pathname.match(/\/:(\w+)\*$/);
  const prefix = wildcard ? source.pathname.slice(0, wildcard.index) : source.pathname;
  return { ...rule, destination, prefix: pathKey(prefix), parameter: wildcard?.[1] };
}

function matchRule(rule, path) {
  const key = pathKey(path);
  if (key === rule.prefix) return "";
  return rule.parameter && key.startsWith(`${rule.prefix}/`) ? path.slice(rule.prefix.length + 1) : null;
}

function follow(rules, start) {
  const url = new URL(start, ORIGIN);
  const visited = new Map();
  const steps = [];
  // A growing wildcard can be infinite without ever repeating a URL.
  for (let hops = 0; hops <= rules.length + 1; hops++) {
    const key = pathKey(url.pathname);
    if (visited.has(key)) return { cycle: steps.slice(visited.get(key)) };
    visited.set(key, steps.length);
    const rule = rules.find((candidate) => matchRule(candidate, url.pathname) !== null);
    if (!rule) return { url, steps };
    steps.push(rule);
    const suffix = matchRule(rule, url.pathname);
    url.pathname = rule.destination.pathname.replace(/\/:(\w+)\*/g, (_, parameter) =>
      parameter === rule.parameter && suffix ? `/${suffix}` : "");
    url.pathname = url.pathname.replace(/\/+$/, "") || "/";
    // Explicit destination parameters override matching tracking parameters.
    for (const key of new Set(rule.destination.searchParams.keys())) {
      url.searchParams.delete(key);
      for (const value of rule.destination.searchParams.getAll(key)) url.searchParams.append(key, value);
    }
    if (rule.destination.hash) url.hash = rule.destination.hash;
  }
  return { cycle: steps };
}

export function validateRedirectRules(input) {
  const rules = input.map(prepareRule);
  if (rules.some((rule) => !rule)) throw new Error("Invalid application redirect path");
  const sources = new Set();
  for (const rule of rules) {
    const key = `${rule.prefix}${rule.parameter ? "/:*" : ""}`;
    if (sources.has(key)) throw new Error(`Duplicate application redirect: ${rule.source}`);
    sources.add(key);
    for (const path of [rule.prefix, `${rule.prefix}/redirect-validation`]) {
      const { cycle } = follow(rules, path);
      if (cycle) throw new Error(`Application redirect loop: ${cycle.map(({ source }) => source).join(" -> ")}`);
    }
  }
}

export function createRedirectResolver(cmsRules = []) {
  // Generated legal aliases are also enforced by the blog page. They must win
  // over editorial rules, or legal -> blog -> legal could loop at render time.
  const implicit = cmsRules.filter((rule) => rule?.statusCode === 308);
  const editorial = cmsRules.filter((rule) => rule?.statusCode !== 308);
  const seen = new Set();
  let rules = [
    // Preserve Next config's method-preserving 308/307 semantics now that
    // middleware emits application redirects alongside editorial 301/302s.
    ...siteRedirectRules.map((rule) => ({ ...rule, statusCode: rule.permanent ? 308 : 307, fixed: true })),
    ...implicit.map((rule) => ({ ...rule, fixed: true })),
    ...editorial,
  ].map(prepareRule).filter((rule) => {
    if (!rule) return false;
    const key = `${rule.prefix}${rule.parameter ? "/:*" : ""}`;
    if (seen.has(key) || (!rule.parameter && rule.prefix === pathKey(rule.destination.pathname))) return false;
    seen.add(key);
    return true;
  });

  const blocked = new Set();
  for (const rule of rules) {
    const { cycle } = follow(rules, rule.source.replace(/\/:(\w+)\*$/, ""));
    for (const member of cycle || []) if (!member.fixed) blocked.add(member);
  }
  rules = rules.filter((rule) => !blocked.has(rule));

  function getRedirect(href) {
    const start = internalUrl(href);
    if (!start) return undefined;
    const result = follow(rules, start);
    if (result.cycle || !result.steps.length) return undefined;
    const statusOf = (rule) => REDIRECT_STATUSES.has(rule.statusCode)
      ? rule.statusCode : rule.permanent ? 301 : 302;
    const temporary = result.steps.find((rule) => ![301, 308].includes(statusOf(rule)));
    const canonical = canonicalCasePaths.find((path) => path === pathKey(result.url.pathname));
    if (canonical) result.url.pathname = canonical;
    return { destination: hrefOf(result.url), statusCode: statusOf(temporary || result.steps[0]) };
  }

  function resolveHref(href) {
    const url = internalUrl(href);
    if (!url) return href;
    const redirect = getRedirect(href);
    if (redirect) return redirect.destination;
    const canonical = canonicalCasePaths.find((path) => path === pathKey(url.pathname));
    if (canonical) return `${canonical}${url.search}${url.hash}`;
    if (url.protocol !== "https:" || url.hostname !== "www.dholeratimes.com"
        || (url.pathname !== "/" && url.pathname.endsWith("/"))) {
      url.pathname = url.pathname.replace(/\/+$/, "") || "/";
      return hrefOf(url);
    }
    return href;
  }

  return { getRedirect, resolveHref, blockedRules: [...blocked].map(({ source, destination }) => ({ source, destination: hrefOf(destination) })) };
}

const staticResolver = createRedirectResolver();
export const resolveInternalHref = (href) => staticResolver.resolveHref(href);
