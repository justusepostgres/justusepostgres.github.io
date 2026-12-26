import page from '../landing/.out/index.html?raw';

// The page is assembled by scripts/build-landing.mjs, which runs before Astro.
export const GET = () => new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
