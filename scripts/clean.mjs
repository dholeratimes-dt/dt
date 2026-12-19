import { lstat, readdir, realpath, rm } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const buildDirectories = [".next", ".next-perf"];
const reportDirectories = ["tmp/blog-performance", "tmp/di", "tmp/seo-audit"];

async function existingStat(path) {
  try {
    return await lstat(path);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function generatedPath(root, directory) {
  const target = resolve(root, directory);
  const local = relative(root, target);
  if (!local || local === ".." || local.startsWith(`..${sep}`) || isAbsolute(local)) {
    throw new Error(`Refusing to remove a path outside the project: ${target}`);
  }

  // A junction in tmp or a build directory must never redirect cleanup outside
  // the checkout, even when its textual path appears to be inside the project.
  let current = root;
  for (const part of local.split(sep)) {
    current = resolve(current, part);
    if ((await existingStat(current))?.isSymbolicLink()) {
      throw new Error(`Refusing to clean through a symlink or junction: ${current}`);
    }
  }
  return target;
}

async function diskUsage(path) {
  const stat = await existingStat(path);
  if (!stat || stat.isSymbolicLink()) return 0;
  if (!stat.isDirectory()) return stat.size;
  let bytes = 0;
  for (const entry of await readdir(path)) bytes += await diskUsage(resolve(path, entry));
  return bytes;
}

export async function cleanProject({ root = projectRoot, args = [], log = console.log } = {}) {
  const flags = new Set(args);
  for (const flag of flags) {
    if (!["--cache", "--reports", "--dry-run"].includes(flag)) {
      throw new Error(`Unknown cleanup option: ${flag}`);
    }
  }
  if (flags.has("--cache") && flags.has("--reports")) {
    throw new Error("Choose either --cache or --reports.");
  }

  const directories = flags.has("--cache")
    ? buildDirectories.map((directory) => `${directory}/cache`)
    : flags.has("--reports") ? reportDirectories : [...buildDirectories, ...reportDirectories];
  const resolvedRoot = await realpath(root);
  // Validate every path before deleting anything.
  const targets = [];
  for (const directory of directories) {
    targets.push({ directory, target: await generatedPath(resolvedRoot, directory) });
  }

  let totalBytes = 0;
  for (const { directory, target } of targets) {
    const bytes = await diskUsage(target);
    totalBytes += bytes;
    if (!flags.has("--dry-run")) {
      await rm(target, { recursive: true, force: true, maxRetries: 3 });
    }
    log(`${flags.has("--dry-run") ? "Would remove" : "Removed"} ${directory} (${(bytes / 1024 ** 2).toFixed(2)} MiB)`);
  }
  log(`${flags.has("--dry-run") ? "Reclaimable" : "Reclaimed"}: ${(totalBytes / 1024 ** 3).toFixed(2)} GiB`);
  return totalBytes;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  await cleanProject({ args: process.argv.slice(2) });
}
