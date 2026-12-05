import { rm } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const generatedDirectories = [".next", ".next-perf", "tmp/blog-performance", "tmp/di"];

for (const directory of generatedDirectories) {
  const target = resolve(projectRoot, directory);
  const relativeTarget = relative(projectRoot, target);

  if (!relativeTarget || relativeTarget.startsWith("..") || isAbsolute(relativeTarget)) {
    throw new Error(`Refusing to remove a path outside the project: ${target}`);
  }

  // rm removes nested symlinks themselves without traversing their targets.
  await rm(target, { recursive: true, force: true, maxRetries: 3 });
  console.log(`Removed ${directory}`);
}
