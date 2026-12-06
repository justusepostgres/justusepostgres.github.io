import { defineConfig } from 'astro/config';

const site = (process.env.SITE_URL || 'https://justusepostgres.github.io').replace(/\/+$/, '');
const rawBase = process.env.BASE_PATH ?? '/';
const base = rawBase === '' || rawBase === '/' ? '/' : rawBase;

export default defineConfig({
  site,
  base,
});
