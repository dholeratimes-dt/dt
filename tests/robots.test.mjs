import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import nextConfig from '../next.config.mjs';

test('static robots.txt allows public pages and advertises the canonical sitemap', () => {
  const body = readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8');
  const directives = body.trim().split(/\r?\n/).filter(Boolean).map(line => {
    const match = line.match(/^(User-agent|Allow|Disallow|Sitemap):\s*(\S+)$/i);
    assert.ok(match, `Invalid robots directive: ${line}`);
    return [match[1].toLowerCase(), match[2]];
  });
  assert.deepEqual(directives, [
    ['user-agent', '*'], ['allow', '/'], ['disallow', '/api/'],
    ['disallow', '/studio/'], ['disallow', '/costsheet/'],
    ['sitemap', 'https://www.dholeratimes.com/sitemap.xml'],
  ]);
  assert.equal(existsSync(new URL('../src/app/robots.js', import.meta.url)), false,
    'A generated robots route must not conflict with the static crawl resource');
});

test('robots.txt can be cached without caching HTML or API responses', async () => {
  const rules = await nextConfig.headers();
  const robots = rules.find(rule => rule.source === '/robots.txt');
  assert.ok(robots);
  const cache = robots.headers.find(header => header.key.toLowerCase() === 'cache-control');
  assert.match(cache.value, /\bpublic\b/);
  assert.match(cache.value, /\bmax-age=3600\b/);
  assert.equal(rules.some(rule => rule.source === '/:path*'), false);
});
