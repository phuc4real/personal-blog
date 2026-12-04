This is **dafuklab.xyz**, phuc le's personal blog: an EmDash site (a CMS built on Astro with a full admin UI), deployed to Cloudflare Workers on the Free plan. The UI is a cyberpunk theme ported from the earlier Angular version of the blog (git tag `angular-final`) and refined since.

## Commands

```bash
npm run dev              # Astro dev server (local D1/R2 in .wrangler/state)
npm run typecheck        # astro check
npm run build            # production build (Worker "dafuklab")
npm run preview          # run the production build locally (workerd)
npx emdash types         # Regenerate TypeScript types from a running site
```

The admin UI is at `http://localhost:4321/_emdash/admin` locally and `https://dafuklab.xyz/_emdash/admin` in production (behind Cloudflare Access).

**Production deploys happen automatically**: Workers Builds deploys the `release` branch. Don't run `npm run deploy` / `wrangler deploy` for production unless asked.

## Key Files

| File                          | Purpose                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------- |
| `astro.config.mjs`            | Astro config: `emdash()` (D1 + R2), Workers Cache + `routeRules`, Audiowide + Chakra Petch + Share Tech Mono fonts, attribute scoping |
| `wrangler.jsonc`              | Worker `dafuklab` on the `dafuklab.xyz` custom domain, D1/R2/DO bindings, cron                 |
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
| Home         | `/`             | Terminal session (`whoami`, `ls posts/`) whose output is the post list     |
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
- Site settings: `title` (tab title of the home page, OG site name, RSS), `tagline` (home meta description, RSS), timezone `Asia/Ho_Chi_Minh`. The home intro text itself is hard-coded in `index.astro`.

## Theme rules

- **Keep the cyberpunk theme**: near-black void with a vertical grid, neon magenta + cyan + purple, the Audiowide glitch logo, the framed content column with BACK / TOP corners, lowercase headings. Page styles started as verbatim copies of the Angular version (`git show angular-final:<path>`, see the "Ported verbatim from …" comments); deliberate changes are marked `[astro]`.
- UI pass of 2026-12-04 (keep these decisions):
  - Type: headings in **Chakra Petch** (`--font-display`, global `:where(h1…h4)` rule), reading text at `--text-body` (16px; posts 17px). Don't drop reading text back to 14px.
  - Width: frame 720px, reading column `--content-max` 660px (~70 characters per line).
  - Colour: `--purple-muted` is for borders only (2.8:1); purple **text** uses `--purple-text`. Light mode deepens `--neon-magenta` / `--accent-cyan` so text passes AA on lavender.
  - Home shows one post list: no duplicate "what's new" box or link box repeating the sidebar. Post titles are the links; their hover is the logo-style magenta/cyan split.
- Cyberpunk pass of 2026-12-04 (keep these decisions):
  - Every colour has one job: magenta = brand (logo, titles, current page), cyan = interactive, `--text-read` (chrome silver) = text you read, yellow = HUD (frame corners, focus ring, selection), green = terminal (prompts, data stream, code), red = errors only. Light mode has deeper values for each.
  - Terminal voice uses `--font-terminal` (Share Tech Mono): prompts, dates, `[back]` / `[top]`, footer, code, table headers. Lowercase, no ALL-CAPS labels.
  - The home page's one orchestrated moment is the terminal session typing itself out (pure CSS, skipped under reduced motion). Don't add more load animations elsewhere.
  - Voids around the frame (desktop only): a status panel in the right column (author's local time, last post, RSS; hidden under 1120px), the outlined vertical sign `実験室` under it (system CJK fonts, decorative), and a fixed skyline across the bottom (`public/assets/skyline*.svg` used as masks, tinted by theme tokens; hidden under 980px). `.shell` is transparent for this; `.main` keeps a solid background so the skyline never sits behind reading text. The panel queries the latest post, so PageShell sets that cache hint too.
  - Ambient effects stay cheap: static noise (`body::after`), HUD brackets (`.main-frame::before`), one green packet on the frame edge (`.main::before`, background-position only, off under reduced motion).
  - BACK is hidden on `/` and on phones, and goes to `/` when the visitor arrived from another site. TOP only shows when the page scrolls. Reveal-on-scroll never hides content that is already on screen at load.
- `scopedStyleStrategy: "attribute"` is intentional: it reproduces Angular's `[_ngcontent]` specificity so page styles beat same-named global classes. Don't switch it back to `where`.
- CSS bundle order differs between `astro dev` and the production build. When two rules have equal specificity, don't rely on order -- raise specificity (see the `.not-found .title` fix). Check visual changes on a production build (`npm run build && npm run preview`), not only on the dev server.
- Colours come from the CSS variables at the top of `global.scss` (dark default, `[data-theme="light"]` overrides). Don't hard-code new colours.
- Rich text from the CMS is styled by `.prose` in `global.scss` using the same values as the hand-written pages.
- Accessibility is at Lighthouse 100: keep visible text inside accessible names (e.g. `MORE<span class="visually-hidden"> about …</span>`), and keep `prefers-reduced-motion` handling.

## Deploy & environments

- `release` branch → Workers Builds → Worker `dafuklab` on `dafuklab.xyz` (D1 `dafuklab`, R2 `dafuklab-media`).
- There is no preview/staging Worker any more (removed 2026-12-04). If one is added back as a wrangler env: give it `"routes": []` (`routes` is inherited from the top level; a preview deploy once took the production domain), and remember the env is chosen at **build** time (`CLOUDFLARE_ENV=<env> astro build`), not with `wrangler deploy --env`.
- Free plan: no `worker_loaders` (sandboxed plugins), 10 ms CPU per request -- keep pages cacheable.
- Secrets: `EMDASH_ENCRYPTION_KEY` per Worker (different values). Never commit `.env`.
