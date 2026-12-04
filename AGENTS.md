This is **dafuklab.xyz**, phuc le's personal blog: an EmDash site (a CMS built on Astro with a full admin UI), deployed to Cloudflare Workers on the Free plan. The UI is a cyberpunk theme ported verbatim from the earlier Angular version of the blog (git tag `angular-final`).

## Commands

```bash
npm run dev              # Astro dev server (local D1/R2 in .wrangler/state)
npm run typecheck        # astro check
npm run build            # production build (Worker "dafuklab")
npm run deploy:preview   # build + deploy the preview Worker (workers.dev, own DB)
npx emdash types         # Regenerate TypeScript types from a running site
```

The admin UI is at `http://localhost:4321/_emdash/admin` locally and `https://dafuklab.xyz/_emdash/admin` in production (behind Cloudflare Access).

**Production deploys happen automatically**: Workers Builds deploys the `release` branch. Don't run `npm run deploy` / `wrangler deploy` for production unless asked.

## Key Files

| File                          | Purpose                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------- |
| `astro.config.mjs`            | Astro config: `emdash()` (D1 + R2), Workers Cache + `routeRules`, Audiowide font, attribute scoping |
| `wrangler.jsonc`              | Worker `dafuklab` (custom domain) and `env.preview` (`dafuklab-preview`, workers.dev only)     |
| `src/worker.ts`               | Worker entry: extends `EmDashWorker`, strips `Server-Timing` on public pages                    |
| `src/live.config.ts`          | EmDash loader registration (boilerplate -- don't modify)                                       |
| `seed/seed.json`              | Schema + initial content. Only applied to an empty database by the setup wizard                |
| `emdash-env.d.ts`             | Generated types for collections (auto-regenerated on dev server start)                         |
| `src/layouts/PageShell.astro` | The only layout: sidebar (glitch logo, menu, theme toggle), content frame, footer, EmDash head/body wiring |
| `src/styles/global.scss`      | Global theme (tokens, backgrounds, reveal animation) + `.prose` styles for Portable Text       |
| `src/scripts/shell.ts`        | Client script: theme toggle, BACK / TOP buttons, reveal-on-scroll observer                     |
| `src/lib/site.ts`             | Site identity (settings + cache hint), title suffix, the one date format (`YYYY.MM.DD`)         |
| `src/lib/reveal.ts`           | `reveal(delayMs, distance)` → inline style for `.reveal-on-scroll` elements                    |
| `plan.md`                     | Migration log (Angular → EmDash) with decisions, incidents, and verification results           |

## Skills

Agent skills are in `.agents/skills/`. Load them when working on specific tasks:

- **building-emdash-site** -- Querying content, rendering Portable Text, schema design, seed files, site features (menus, widgets, search, SEO, comments, bylines). Start here.
- **creating-plugins** -- Building EmDash plugins with hooks, storage, admin UI, API routes, and Portable Text block types.
- **emdash-cli** -- CLI commands for content management, seeding, type generation, and visual editing flow.

## Documentation

The EmDash docs are available as an MCP server at `https://docs.emdashcms.com/mcp` (configured in `.mcp.json`, `.vscode/mcp.json`). When you need to verify an API, hook, config option, field type, or pattern, call `search_docs` rather than relying on training-data recall.

## Rules

- All content pages are server-rendered (`output: "server"`). No `getStaticPaths()` for CMS content.
- Image fields are objects (`{ src, alt }`), not strings. Use `<Image image={...} />` from `"emdash/ui"`.
- `entry.id` is the slug (for URLs). `entry.data.id` is the database ULID (for API calls like `getEntryTerms`).
- **Caching is on** (Workers Cache). Every route that renders CMS data must call `Astro.cache.set(cacheHint)` for each query, and use the `WithCacheHint` variants for settings, menus, taxonomies and widget areas -- otherwise edits in the admin won't purge the cached page. New public routes also need an entry in `routeRules` in `astro.config.mjs` to be cached at all.
- Taxonomy names in queries must match the seed's `"name"` field exactly (`"category"`, `"tag"`).
- Changing `seed/seed.json` does **not** change the production schema. Change schema in the admin (or `npx emdash schema …`) and sync back with `emdash export-seed`.

## Pages

| Page         | Path            | Source                                                                    |
| ------------ | --------------- | ------------------------------------------------------------------------- |
| Home         | `/`             | Welcome banner (dismissible), "what's new" (latest 3), post list           |
| Post         | `/post/[slug]`  | `posts` entry: date, title, optional featured image, Portable Text body    |
| CMS page     | `/[slug]`       | Any `pages` entry, e.g. `/about`                                           |
| Projects     | `/project`      | `projects` collection, ordered by `sort_order`                             |
| Contact      | `/contact`      | Static; the e-mail is assembled by a script (not plain text in the HTML)   |
| 404          | `/404`          | Real 404 status, `noindex`                                                 |
| RSS          | `/rss.xml`      | Latest posts                                                               |
| Sitemap/robots | `/sitemap.xml`, `/robots.txt` | Served by EmDash (robots editable in admin → SEO)      |

## Schema

- `posts`: `title`, `excerpt`, `content` (Portable Text), `featured_image`. URL `/post/{slug}`. Drafts, revisions, scheduling, search, SEO.
- `projects`: `title`, `url`, `description`, `sort_order`. Not routable (listed on `/project`).
- `pages`: `title`, `content`. URL `/{slug}`.
- Taxonomies: `category`, `tag`. Menu: `primary` (blog, about, project, contact) drives the sidebar.
- Site settings: `title` (tab title of the home page, OG site name, RSS), `tagline` (home meta description, RSS), timezone `Asia/Ho_Chi_Minh`. The welcome banner text itself is hard-coded in `index.astro`.

## Theme rules

- **Keep the cyberpunk theme pixel-identical to the Angular version.** Page styles were copied verbatim; deliberate deviations are marked `[astro]` in comments. The original sources can be read with `git show angular-final:<path>` (paths are in the "Ported verbatim from …" comments).
- `scopedStyleStrategy: "attribute"` is intentional: it reproduces Angular's `[_ngcontent]` specificity so page styles beat same-named global classes. Don't switch it back to `where`.
- CSS bundle order differs between `astro dev` and the production build. When two rules have equal specificity, don't rely on order -- raise specificity (see the `.not-found .title` fix). Check visual changes on a production build (`npm run deploy:preview`), not only on the dev server.
- Colours come from the CSS variables at the top of `global.scss` (dark default, `[data-theme="light"]` overrides). Don't hard-code new colours.
- Rich text from the CMS is styled by `.prose` in `global.scss` using the same values as the hand-written pages.
- Accessibility is at Lighthouse 100: keep visible text inside accessible names (e.g. `MORE<span class="visually-hidden"> about …</span>`), and keep `prefers-reduced-motion` handling.

## Deploy & environments

- `release` branch → Workers Builds → Worker `dafuklab` on `dafuklab.xyz` (D1 `dafuklab`, R2 `dafuklab-media`).
- `npm run deploy:preview` → Worker `dafuklab-preview` on `dafuklab-preview.df68.workers.dev` (D1 `dafuklab-preview`, R2 `dafuklab-media-preview`), kept in *staging* (noindex).
- `env.preview` **must keep `"routes": []`**: `routes` is inherited from the top level, and without it a preview deploy takes the production domain (this happened once).
- The Cloudflare env is chosen at **build** time (`CLOUDFLARE_ENV`), not with `wrangler deploy --env`.
- Free plan: no `worker_loaders` (sandboxed plugins), 10 ms CPU per request -- keep pages cacheable.
- Secrets: `EMDASH_ENCRYPTION_KEY` per Worker (different values). Never commit `.env`.
