import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import * as availability from "../../src/lib/sanityAvailability.mjs";

const require = createRequire(import.meta.url);
const { transformSync } = require("next/dist/build/swc");
const React = require("react");

export function loadComponent(file, mocks = {}) {
  const { code } = transformSync(readFileSync(new URL(file, import.meta.url), "utf8"), {
    filename: file,
    jsc: {
      parser: { syntax: "ecmascript", jsx: true },
      transform: { react: { runtime: "automatic" } },
      target: "es2020",
    },
    module: { type: "commonjs" },
  });
  const module = { exports: {} };
  vm.runInNewContext(code, {
    module, exports: module.exports, console, process, performance,
    require: (name) => mocks[name] || require(name),
  });
  return module.exports;
}

const ContentUnavailable = loadComponent("../../src/app/(main)/components/ContentUnavailable.jsx", {
  "next/link": ({ href, children, ...props }) => React.createElement("a", { href, ...props }, children),
}).default;

export const contentFallback = loadComponent("../../src/lib/contentFallback.jsx", {
  "../app/(main)/components/ContentUnavailable": ContentUnavailable,
  "./sanityAvailability.mjs": availability,
});
