import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import { getTailwindContent } from '../scripts/tailwind-content.mjs';

test('CSS covers public pages, shared chrome, dynamic forms, and gallery dialogs', () => {
  const files = new Set(getTailwindContent());
  for (const path of [
    'src/app/(main)/page.js',
    'src/app/(main)/dholera-updates/blogs/[slug]/page.js',
    'src/app/(main)/legal-document/[slug]/page.js',
    'src/app/(main)/components/Navbar.jsx',
    'src/app/(main)/components/Footer.jsx',
    'src/app/(main)/components/home2/HeroForm.jsx',
    'src/app/(main)/components/home2/PopUpForm.jsx',
    'src/app/(main)/gallery/dholera-sir-progress/GalleryModal.jsx',
  ]) assert.ok(files.has(resolve(path)), `${path} must contribute its styles`);
  assert.equal(files.has(resolve('src/app/(main)/Home.js')), false);
  assert.equal(files.has(resolve('src/app/(main)/NewHome.js')), false);
});
