import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const extensions = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.mdx', '.css'];
const entryName = /^(page|layout|template|loading|error|global-error|not-found|default|route)\.(?:[cm]?[jt]sx?|mdx)$/;

// Tailwind's broad source glob also includes abandoned page/component versions.
// Follow local imports from every App Router entry, including dynamic imports,
// so only code that can actually render contributes utilities to the CSS.
export function getTailwindContent() {
  const files = new Set();
  function visit(file) {
    if (files.has(file) || !existsSync(file) || !statSync(file).isFile()) return;
    files.add(file);
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/["'](@\/[^"'\r\n]+|\.\.?\/[^"'\r\n]+)["']/g)) {
      const specifier = match[1];
      const base = specifier.startsWith('@/')
        ? resolve(root, 'src', specifier.slice(2))
        : resolve(dirname(file), specifier);
      const candidates = extname(base)
        ? [base]
        : [...extensions.map(extension => base + extension), ...extensions.map(extension => join(base, 'index' + extension))];
      const dependency = candidates.find(candidate => extensions.includes(extname(candidate)) && existsSync(candidate) && statSync(candidate).isFile());
      if (dependency) visit(dependency);
    }
  }
  function findEntries(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) findEntries(path);
      else if (entryName.test(entry.name)) visit(path);
    }
  }
  findEntries(join(root, 'src/app'));
  return [...files].sort();
}
