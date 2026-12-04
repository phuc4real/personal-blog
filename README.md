# phuc le's blog

Source of [dafuklab.xyz](https://dafuklab.xyz): a small personal blog with a cyberpunk look (neon magenta on black, glitch logo, scanlines, light mode included).

Posts, pages and projects are written in a CMS admin, so publishing doesn't need a code change or a deploy.

## Stack

- [Astro](https://astro.build) 7, server-rendered
- [EmDash](https://docs.emdashcms.com) CMS: admin UI, Portable Text, drafts, revisions, scheduling, search, SEO, sitemap, RSS
- Cloudflare Workers (Free plan):
  - D1 for content
  - R2 for media
  - KV for sessions
  - Workers Cache in front of the pages
- Cloudflare Access in front of the admin

The theme was ported verbatim from the earlier Angular version of the blog. That version is kept at the git tag [`angular-final`](../../tree/angular-final).

## Running locally

Requires Node.js 22.23 or later (Astro 7).

```bash
npm install
npm run dev
```

The dev server runs on http://localhost:4321. It uses a local D1 database and a local R2 bucket under `.wrangler/state`.

Open http://localhost:4321/_emdash/admin. The first time, the setup wizard runs: choose to load the sample content (it comes from `seed/seed.json`), then create a passkey.

`.env` must contain `EMDASH_ENCRYPTION_KEY`. Generate one with `npx emdash secrets generate`.

## Writing

Everything is done in the admin at `https://dafuklab.xyz/_emdash/admin`.

| What | Where in the admin | Shows up at |
| --- | --- | --- |
| Posts | Posts | `/` and `/post/<slug>` |
| Pages | Pages | `/<slug>`, e.g. `/about` |
| Projects | Projects | `/project` |
| Sidebar links | Menus → primary | The sidebar |
| Site title, tagline | Settings | Page titles, RSS |

Publishing purges the cached pages it affects right away.

## Deploying

| Environment | URL | How it is deployed |
| --- | --- | --- |
| Production | https://dafuklab.xyz | Push or merge to `release`. Workers Builds builds and deploys it. |
| Preview | https://dafuklab-preview.df68.workers.dev | `npm run deploy:preview`, by hand. Has its own database and bucket, and is hidden from search engines. |

To roll back code, open the dashboard → Workers → `dafuklab` → Deployments, or run `npx wrangler rollback`. Content is not affected by a rollback.

Other commands:

```bash
npm run typecheck        # astro check
npm run build            # production build into dist/
npx emdash types         # regenerate collection types from a running site
```

## Project layout

```
src/
  layouts/PageShell.astro   sidebar, content frame, footer; the only layout
  pages/                    index, post/[slug], [slug], project, contact, 404, rss.xml
  styles/global.scss        theme variables, backgrounds, animations, rich-text styles
  scripts/shell.ts          theme toggle, BACK / TOP, reveal on scroll
  lib/                      site settings, date format, reveal helper
  worker.ts                 Worker entry (EmDash + header clean-up)
seed/seed.json              schema and initial content for a new database
wrangler.jsonc              production and preview Workers
```

`AGENTS.md` has the detailed rules for working on the code: caching, theme, environments.

`plan.md` is the log of the migration from Angular to EmDash.

## License

[MIT](LICENSE)
