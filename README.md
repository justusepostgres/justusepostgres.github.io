# justusepostgres.github.io

Organization landing page for [justusepostgres](https://github.com/justusepostgres) (`https://justusepostgres.github.io`).

One static page: what each project is, how they relate to PostgreSQL, how to start, what was measured, and what to know first.

- [`pg_lamina`](https://justusepostgres.github.io/pg_lamina/) — Columnar OLAP inside PostgreSQL
- [`pg_flaro`](https://justusepostgres.github.io/pg_flaro/) — In-memory RESP2/RESP3 cache inside PostgreSQL
- [`pg_broker`](https://justusepostgres.github.io/pg_broker/) — Kafka-compatible event streaming inside PostgreSQL
- [`resp-bench`](https://justusepostgres.github.io/resp-bench/) — Durability-aware RESP benchmark suite and leaderboard

## Local Development

```bash
npm install
npm run dev
```

Open `/index.html`; the dev server does not map `/` to it. Run the command again after editing `src/landing/`.

## Build

```bash
npm run build
npm run preview
```

`scripts/build-landing.mjs` assembles `src/landing/` into one HTML file that carries the whole first screen (text, styles, first-screen fonts, WebGL renderer), and Astro publishes it with `public/`.

| Path | What it holds |
| --- | --- |
| `src/landing/page.html` | All text and links |
| `src/landing/first.css`, `rest.css`, `dark.css` | Styles for the first screen, for the rest, and the dark colours |
| `src/landing/solids.js` | The shapes: the cut drum, and the boxes for each project |
| `src/landing/stage.js` | Camera, drag, and one key per scroll step |
| `src/landing/gl.js` | The glass renderer |
| `public/img/` | Stills for browsers without WebGL 2 and for reduced motion |

After changing the text of the first screen, run `scripts/subset-fonts.sh` (needs `uv`). After changing the shapes, take the stills again.

The theme is stored under `starlight-theme`, the key the documentation sites use, so a choice made here holds there.

Fonts: Imbue, Piazzolla and Red Hat Mono, under the SIL Open Font License (`public/fonts/OFL-*.txt`).

## Deployment

Pushing to `main` on `github.com/justusepostgres/justusepostgres.github.io` (with GitHub Pages source set to **GitHub Actions**) builds and deploys the site automatically via `.github/workflows/pages.yml`.
