# justusepostgres.github.io

Organization landing page for [justusepostgres](https://github.com/justusepostgres) (`https://justusepostgres.github.io`).

Built with Astro to match the visual language and shared light/dark theme toggle of:

- [`pg_lamina`](https://justusepostgres.github.io/pg_lamina/) — Columnar OLAP inside PostgreSQL
- [`pg_flaro`](https://justusepostgres.github.io/pg_flaro/) — In-memory RESP2/RESP3 cache inside PostgreSQL
- [`pg_broker`](https://github.com/justusepostgres/pg_broker) — Kafka-compatible event streaming inside PostgreSQL
- [`resp-bench`](https://justusepostgres.github.io/resp-bench/) — Durability-aware RESP benchmark suite and leaderboard

## Local Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Deployment

Pushing to `main` on `github.com/justusepostgres/justusepostgres.github.io` (with GitHub Pages source set to **GitHub Actions**) builds and deploys the site automatically via `.github/workflows/pages.yml`.
