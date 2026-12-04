# Plan: Migrate personal-blog → EmDash CMS + deploy lên Cloudflare

> Ngày lập: 2026-12-04 · Branch hiện tại: `release` · Đề xuất branch làm việc: `feat/emdash-migration`
>
> **Đã chốt:** domain `dafuklab.xyz` (zone đã có trên Cloudflare) · **Workers Free plan** · rebuild hoàn toàn bằng Astro · **giữ nguyên 100% style/theme cyberpunk hiện tại**.
>
> **Hiện trạng production:** bản Angular đang chạy tại https://dafuklab.xyz trên **Cloudflare Pages, project `personal-blog`** (static + SPA fallback: mọi path đều trả 200).
>
> **Tên tài nguyên mới:** Worker `dafuklab`, D1 `dafuklab`, R2 `dafuklab-media` (bản preview thêm hậu tố `-preview`). Cố ý đặt khác tên Pages project `personal-blog` để không lẫn trong danh sách Workers & Pages.

---

## 1. Review hiện trạng

### 1.1 Kiến trúc hiện tại

| Thành phần | Hiện trạng |
|---|---|
| Framework | Angular 21 SPA (standalone, signals, OnPush, lazy routes), **không SSR/prerender** |
| Content | `public/posts/*.md` + `public/posts/index.json` (khai báo tay), hiện có **1 post** (`hello-world`) |
| Data layer | `BlogService` fetch `/posts/index.json` và `/posts/{slug}.md` lúc runtime |
| "Markdown" | `utils/markdown.ts` chỉ parse frontmatter (`title`, `dateKey`); body được split theo `\n\n` và render **plain text** |
| Trang tĩnh | `about`, `contact`, `project` (data projects hard-code trong component), `not-found` |
| Style | `src/styles.scss` (~400 dòng, CSS custom props, dark/light qua `[data-theme]`), `page-shell.component.scss`, style inline từng page |
| Deploy | Chưa có (chỉ `http-server` local preview) |

### 1.2 Vấn đề đáng chú ý (nên xử lý trong lúc migrate)

1. **Markdown không thực sự được render** – heading, link, list, code block, image… đều hiện thành text thô (`post-detail.component.ts`). Đây là hạn chế lớn nhất cho một blog.
2. **Metadata bị lặp** giữa `index.json` và frontmatter → dễ lệch. Ví dụ đang lệch: `index.json` có `"title": " Hello world"` (dư khoảng trắng đầu).
3. **SEO yếu**: SPA thuần, mọi post có `<title>` là `Post | phuc le`, không có meta description/OG theo post, không sitemap, không RSS.
4. **404 giả**: route `**` redirect client-side sang `/404` → HTTP status luôn 200; deploy static cần thêm SPA fallback.
5. **Không nhất quán**: section "what's new" hiển thị `dateKey` thô (`20260105`) còn danh sách bên dưới format `2026.01.05`; `topPosts` có sort nhưng `posts()` thì không sort.
6. **FOUC theme**: theme từ `localStorage` chỉ áp dụng sau khi Angular bootstrap → user light-mode sẽ thấy nháy dark.
7. **Hard-code**: footer `© 2026`, "Last updated: 2026-01-02" ở about, danh sách projects trong component.
8. **Email plaintext** ở contact page → dễ bị bot cào spam.
9. **README lỗi thời**: ghi Angular 19+, thực tế là 21; quy trình thêm post thủ công 2 bước.

Điểm tốt cần **giữ lại**: design system (CSS variables, cyberpunk theme), accessibility (skip-link, aria, `prefers-reduced-motion`), hiệu ứng reveal-on-scroll, cấu trúc page-shell.

### 1.3 Quan sát trên site live (dafuklab.xyz, 2026-12-04)

| Trang | Ghi nhận |
|---|---|
| `/` | Welcome banner (có nút ✕, hiệu ứng scan), box "what's new" (ngày dạng `20260105`), list "new post" (ngày `2026.01.05`) + nút MORE, divider glow, box "EXPLORE MORE" |
| `/post/hello-world` | Chỉ có ngày + title + text thường, không render markdown |
| `/about`, `/project`, `/contact` | Hoạt động tốt; contact dùng bảng 4 dòng (facebook/email/github/myanimelist) |
| URL không tồn tại | Client redirect sang **`/404`** (URL bị đổi, status 200) |
| Light mode | Có, nền sáng + grid tím nhạt; lưu `localStorage.theme` |
| Layout | 3 cột: sidebar (logo glitch SVG + nav + toggle) · khung nội dung viền tím (`--content-max: 520px`, nút BACK góc trên, ▲TOP góc dưới) · khoảng trống bên phải |

---

## 2. Quyết định kiến trúc

**EmDash** là CMS open-source dựa trên **Astro**, chạy trên **Cloudflare Workers**, content lưu ở **D1**, media ở **R2**, admin UI tại `/_emdash/admin`. Core packages đã stable (1.x).

### Lựa chọn: Rewrite frontend sang Astro (đề xuất) ✅

- EmDash là Astro integration → frontend phải là Astro. Port các component Angular sang `.astro` (template gần như HTML thuần, SCSS giữ nguyên được).
- Được SSR thật trên Workers → giải quyết luôn vấn đề SEO, 404 status, FOUC, render rich text (Portable Text).
- Site nhỏ (6 page, ~2.1k dòng TS/SCSS) → chi phí rewrite thấp.

### Phương án bị loại: giữ Angular SPA, dùng EmDash headless qua REST API

Vẫn phải deploy một Astro/EmDash worker riêng chỉ để làm API, phải tự render Portable Text trong Angular, giữ nguyên các vấn đề SEO. Phức tạp hơn mà lợi ích ít hơn → **không chọn**.

### Phân loại nội dung

| Nội dung | Đi về đâu | Lý do |
|---|---|---|
| Blog posts | Collection `posts` (EmDash) | Nội dung chính, cần editor/draft/schedule |
| Projects | Collection `projects` (EmDash) | Hết hard-code, thêm/sửa qua admin |
| About | Collection `pages` (slug `about`) *hoặc* Astro page tĩnh | Muốn sửa qua admin thì dùng `pages` |
| Contact, 404 | Astro page tĩnh | Ít thay đổi |

---

## 2.5 Giữ nguyên theme cyberpunk (yêu cầu bắt buộc)

**Nguyên tắc: port CSS nguyên văn, không redesign, không đổi tên class.** Code hiện tại không dùng `:host`, `::ng-deep` hay `ViewEncapsulation`, nên style chuyển sang Astro gần như copy/paste.

**Inventory cần bê nguyên:**

| Nguồn | Nội dung | Đích trong Astro |
|---|---|---|
| `src/styles.scss` (397 dòng) | Tokens `:root` + `[data-theme="light"]` (màu `--neon-magenta #ff2b9f`, `--accent-cyan #00afec`, `--purple-muted #7e3c93`, `--bg-page #0a0a0f`, các biến `color-mix`, spacing `--space-*`, `--content-max`, `--dur-*`, `--ease-atmospheric`), grid nền `body::before`, `.reveal-on-scroll`, `.motion-scan` / `@keyframes banner-scan`, `.motion-float` / `ambient-float`, `pulse`, khối `prefers-reduced-motion`, breakpoint 768px | `src/styles/global.scss` — **copy nguyên file**, import 1 lần trong layout |
| `page-shell.component.scss` (293 dòng) | Grid 3 cột, sidebar, nav, khung, corner BACK/TOP, footer, skip-link, breakpoint 980 / 720 / 720-landscape / 360px | `<style lang="scss">` trong `PageShell.astro` (scoped) — copy nguyên văn |
| `styles` inline trong từng `*.component.ts` | Style riêng của home / about / project / contact / not-found / post-detail | `<style lang="scss">` trong page `.astro` tương ứng |
| `page-shell.component.html` | Logo glitch SVG 3 lớp (cyan offset, magenta, nửa trên trắng `clip-path`), icon theme toggle | Copy markup nguyên văn |
| `src/index.html` | Font **Audiowide** (Google Fonts, `text=PHUC%20LE`) | Giữ y hệt (hoặc self-host `.woff2` subset để bỏ request ngoài) |
| `public/assets/icon.svg`, `poster.svg` | Favicon, poster | `public/assets/` giữ nguyên đường dẫn |

**Những chỗ cần chú ý khi port:**

- Style scoped của Astro gắn class `astro-xxxx` giống cơ chế emulated của Angular. Nội dung render từ `<PortableText>` **không** nhận style scoped → style cho body bài viết phải dùng `:global(...)` hoặc đặt trong `global.scss` dưới `.event-body`.
- Reveal-on-scroll: giữ class `.reveal-on-scroll` / `.is-visible` và biến `--reveal-delay` / `--reveal-distance`. Directive sẽ thành 1 script dùng chung. Khi JS tắt, element phải **hiện mặc định** (thêm class `js` lên `<html>` rồi mới ẩn), tránh trang trắng.
- Theme: script inline trong `<head>` set `data-theme` trước khi paint; nút toggle cập nhật `aria-pressed` và `aria-label` như bản cũ.
- Welcome banner: lưu trạng thái dismiss trong localStorage như cũ. Banner render ẩn mặc định, script quyết định có hiện hay không, để tránh nháy.
- Style mới (chỉ thêm, không sửa token): typography cho h2/h3, list, `code`/`pre`, blockquote, link, image trong bài viết, dùng lại token có sẵn (magenta cho heading, cyan cho link, viền `--purple-muted`).

**Kiểm tra đúng theme (visual regression):**

1. Trước khi đụng code: chụp screenshot baseline từ production hiện tại cho `/`, `/post/hello-world`, `/about`, `/project`, `/contact`, `/404` × {dark, light} × {1440px, 768px, 375px}. Có thể dùng Playwright `toHaveScreenshot` (lưu ở `tests/visual/`).
2. Sau mỗi page port xong: chạy lại với bản Astro local, sai khác phải ≈ 0 (trừ phần nội dung cố ý thay đổi: ngày thống nhất format, body bài viết rich text).
3. Kiểm thêm thủ công: hover state, glow, banner scan animation, `prefers-reduced-motion`.

---

## 3. Các phase

### Phase 0 – Chuẩn bị (~0.5 ngày)

- [x] Tạo branch `feat/emdash-migration` từ `release`.
- [x] Node **≥ 22.23.4** (máy đang có v26.13.1), Wrangler **≥ 4.135** (đã cài 4.171 làm devDependency).
- [ ] `npx wrangler login` vào account đang chứa zone `dafuklab.xyz`.
- [x] Pages project `personal-blog` **đang nối GitHub**, production branch = **`release`**.
- [ ] Ghi lại build command + output dir hiện tại của Pages (để còn rollback/đối chiếu).
- [ ] ⚠️ **Tắt auto-deploy của Pages trước khi merge bất cứ gì của migration vào `release`:** Pages → `personal-blog` → Settings → Builds → **Branch control** → tắt *automatic production deployments* (hoặc **Pause deployments**). Nếu không, Pages sẽ build code Astro bằng build command của Angular → fail, hoặc deploy ra bản hỏng trong khi `dafuklab.xyz` vẫn còn gắn vào Pages.
- [ ] Đặt *preview deployments* = **None** (hoặc chỉ một số branch), để push lên `feat/emdash-migration` không sinh hàng loạt preview build fail trên Pages.

**Git flow (giữ như hiện tại):** `feat/emdash-migration` → PR vào `main` → merge `main` → `release` = deploy production. Worker mới cũng deploy từ `release`, giống Pages bây giờ.
- [x] `wrangler login` (account `388355fb…`, có Pages project `personal-blog` đang giữ `dafuklab.xyz`).
- [x] ⚠️ **Bật R2 trên dashboard** (đã bật 2026-12-04) (R2 Object Storage → bật/Purchase R2 Plan). Account hiện báo lỗi `10042 Please enable R2`. Phải bật mới deploy được, vì EmDash cần R2 làm media storage (bỏ R2 thì EmDash lưu file xuống đĩa local, Workers không có). Gói R2 Free: 10 GB lưu trữ, 1 triệu thao tác class A + 10 triệu class B mỗi tháng, egress miễn phí. Cloudflare có thể đòi gắn phương thức thanh toán khi bật, nhưng chỉ tính tiền khi vượt hạn mức.
- [x] Tag lại bản Angular cuối: `angular-final` (= `de4a134`). Pages project `personal-blog` đã **xoá** ngày 2026-12-04; muốn chạy lại bản Angular thì checkout tag này, build, `wrangler pages deploy`.
- [ ] Chụp screenshot baseline cho visual regression (mục 2.5).

### Phase 1 – Scaffold EmDash ✅

Scaffold vào thư mục tạm rồi merge vào repo (tránh đè file hiện có):

```bash
npm create emdash@latest -- emdash-tmp --template cloudflare:starter --yes
# hoặc chọn template "Blog" ở chế độ interactive để có sẵn collection posts
```

- [x] Chuyển code Angular cũ sang `legacy/` (bằng `git mv`, xóa ở Phase 7), đưa nội dung scaffold (`create-emdash@1.7.0`, template `cloudflare:blog`) lên root. `public/assets/*.svg` được copy sang `public/assets/`.
- [x] Kiểm tra cấu trúc sinh ra: `astro.config.mjs`, `wrangler.jsonc`, `src/worker.ts`, `src/live.config.ts`, seed nằm ở **`seed/seed.json`** (khai báo qua `package.json#emdash.seed`).
- [x] `.gitignore` đã gộp: `.env`, `.wrangler/`, `dist/`, `.astro/`, `.emdash/migrations.json`. `emdash-env.d.ts` **được commit** (template làm vậy, dev server tự cập nhật).
- [x] **Free plan (bắt buộc)**: xóa `worker_loaders` trong `wrangler.jsonc` và bỏ `sandboxRunner: sandbox()` trong `astro.config.mjs`. Trả lời **No** cho câu hỏi sandboxed plugins khi scaffold. Không bật `coEditing` (không cần cho blog 1 người).
- [x] `npm run dev` chạy được: `/` → 200, `/_emdash/admin` → chuyển sang `/setup`, path sai → **404 thật**. Local có link *dev bypass* (bỏ qua passkey, chỉ có trong dev). Chạy wizard local để ở Phase 2 (sau khi viết seed).
- [x] `wrangler deploy --dry-run` OK cho cả production lẫn preview. Bundle ~21,8 MB chưa nén / ~5,9 MB gzip: **vẫn hợp lệ trên Free**, vì từ 2026-09 Cloudflare bỏ giới hạn nén 3 MB, chỉ còn giới hạn 64 MiB chưa nén cho mọi plan.

**Ghi chú phát hiện trong Phase 1:**

- `@astrojs/cloudflare` (v14) sinh `dist/server/wrangler.json` và **chọn environment lúc build** qua biến `CLOUDFLARE_ENV`, nên `wrangler deploy --env preview` không có tác dụng. Đã thêm script: `npm run build:preview` / `npm run deploy:preview` (dùng `cross-env` để chạy được trên Windows).
- Template có sẵn Durable Object `EMDASH_ROOMS` (co-editing). Giữ lại vì Durable Objects SQLite dùng được trên Free; `coEditing` vẫn tắt.
- npm 11 chặn install script: đã approve `workerd` và `esbuild` (`allowScripts` trong `package.json`). Khi các package này lên version mới thì phải approve lại (`npm install-scripts approve workerd esbuild`).
- `npm audit` báo 5 lỗ hổng high, đều do `ws` nằm trong `miniflare` (chỉ dùng lúc dev, không có trong Worker production). Chưa xử lý.

Config mục tiêu:

```js
// astro.config.mjs
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import { d1, r2 } from '@emdash-cms/cloudflare';
import { defineConfig } from 'astro/config';
import emdash from 'emdash/astro';

export default defineConfig({
  site: 'https://dafuklab.xyz',
  output: 'server',
  adapter: cloudflare(),
  integrations: [
    react(),
    emdash({
      database: d1({ binding: 'DB', session: 'auto' }),
      storage: r2({ binding: 'MEDIA' }),
      migrations: { runtime: 'check', dev: 'auto' },
    }),
  ],
});
```

```jsonc
// wrangler.jsonc (rút gọn)
{
  "name": "dafuklab",
  "main": "./src/worker.ts",
  "compatibility_date": "2026-11-01",
  "compatibility_flags": ["nodejs_compat"],
  "d1_databases": [{ "binding": "DB", "database_name": "dafuklab" }],
  "r2_buckets": [{ "binding": "MEDIA", "bucket_name": "dafuklab-media" }],
  "triggers": { "crons": ["* * * * *"] }   // cần cho scheduled publishing
}
```

### Phase 2 – Content model ✅

Schema + nội dung nằm trong **`seed/seed.json`** (đã validate bằng `npx emdash seed seed/seed.json --validate`). Seed được nhúng vào build và chỉ áp dụng khi DB **còn trống**, trước khi chạy setup wizard. Sau đó schema sống trong DB: đổi qua admin (*Content Types*) hoặc `npx emdash schema …`, **sửa seed không còn tác dụng** với site đã chạy.

**`posts`** – `urlPattern: "/post/{slug}"` (giữ URL cũ), `supports: drafts, revisions, preview, scheduling, search, seo`, tắt comments, cột ngày trong admin = `publishedAt`.

| Field | Type | Thay cho |
|---|---|---|
| `title` | string, required | `title` |
| `excerpt` | text | `preview` trong `index.json` |
| `content` | portableText | body markdown |
| `featured_image` | image | (mới, dùng cho OG image) |
| *(hệ thống)* | `publishedAt` | `dateKey` (`20260105`) |

**`projects`** – không có trang chi tiết (`routable: false`). Fields: `title` (Name), `url` (url, required), `description` (text), `sort_order` (integer).

**`pages`** – `urlPattern: "/{slug}"` → `/about`. Fields: `title`, `content` (portableText).

**Taxonomy:** `category` với 5 term lấy từ trang about (`projects`, `notes`, `tech`, `anime`, `random`) và `tag` (để trống, thêm dần khi viết).

**Khác:** byline `Phuc Le`; menu `primary` = sidebar (`blog` `/`, `about`, `project`, `contact`), sửa được trong admin; settings: title `phuc le's blog`, tagline = câu trong welcome banner, timezone `Asia/Ho_Chi_Minh`. Bỏ widget area của template (design cyberpunk không có sidebar widget).

- [x] Viết seed, reset D1 local, nạp lại: đủ 3 collection, 2 taxonomy, menu, nội dung.
- [x] Dev server sinh `emdash-env.d.ts` với type `Post`, `Project`, `Page`.

**Ghi chú dev local:**

- Link *dev bypass* `/_emdash/api/setup/dev-bypass?redirect=/_emdash/admin` tạo admin giả và nạp seed (kèm nội dung), không cần passkey. Chỉ có ở dev.
- Muốn nạp lại seed thì phải **tắt hẳn dev server** rồi xoá `.wrangler/state`. Trên Windows, dừng `npm run dev` không tự tắt `workerd`, nên tiến trình đó vẫn giữ file DB: phải kill cả cây tiến trình (`taskkill /PID <pid> /T /F`).

### Phase 3 – Port giao diện sang Astro ✅

| Angular (`legacy/`) | Astro |
|---|---|
| `page-shell.component.{html,scss,ts}` | `src/layouts/PageShell.astro` (markup + SCSS nguyên văn) + `src/scripts/shell.ts` (theme, BACK, TOP) |
| `styles.scss` | `src/styles/global.scss` (copy nguyên văn, chỗ sửa đánh dấu `[astro]`) |
| `reveal-on-scroll.directive.ts` | `src/scripts/shell.ts` (`initReveal`) + `src/lib/reveal.ts` (`style={reveal(delay, distance)}`) |
| `home.component.ts` | `src/pages/index.astro` |
| `post-detail.component.ts` | `src/pages/post/[slug].astro` (render Portable Text) |
| `about.component.ts` | `src/pages/[slug].astro` (mọi page trong collection `pages`, gồm `/about`) |
| `project.component.ts` | `src/pages/project.astro` (từ collection `projects`, sort theo `sort_order`) |
| `contact.component.ts` | `src/pages/contact.astro` (tĩnh) |
| `not-found.component.ts` | `src/pages/404.astro` (status 404 thật, `noindex`) |
| `blog.service.ts`, `utils/markdown.ts` | Xoá. Thay bằng `getEmDashCollection` / `getEmDashEntry` |
| — | `src/pages/rss.xml.ts` (từ template, link sang `/post/…`) |

Toàn bộ UI mẫu của template (`Base.astro`, `components/`, `styles/`, `utils/`, trang `/posts`, `/pages`, `/category`, `/tag`, `/search`) đã xoá.

**Quyết định kỹ thuật để giữ theme y hệt:**

- `scopedStyleStrategy: "attribute"` trong `astro.config.mjs`: scope style bằng attribute giống `[_ngcontent-*]` của Angular, nên style của trang vẫn thắng class global trùng tên (`.empty-state`, `.empty-title`…) như cũ. (Mặc định Astro dùng `:where()`, không cộng specificity, sẽ làm lệch.)
- Reveal-on-scroll chỉ ẩn phần tử khi có JS (`:where(html.js) .reveal-on-scroll`). `:where()` giữ specificity như bản gốc (nếu không, `.is-visible { opacity: 1 }` sẽ đè `opacity: 0.8` của số 404).
- Rich text (`.prose` trong `global.scss`) tái dùng giá trị của about `.text/.subtitle/.list/.item`, project `.link`, contact `.table`. Khối code của EmDash có style scoped riêng nên rule dùng `.prose.prose` để thắng mà không cần `!important`.
- Font Audiowide được Astro tự host (`fonts` trong `astro.config.mjs`, preload 1 file woff2 latin). Không còn request tới Google Fonts.

**Đã sửa các vấn đề ở mục 1.2:** markdown/rich text render thật (1); metadata không còn lặp (2); title/description/OG theo từng trang qua `getSeoMeta` + `EmDashHead` (3); 404 status thật, URL không bị đổi (4); ngày thống nhất `YYYY.MM.DD` theo giờ VN, list sort theo `published_at` (5); theme áp dụng trước khi paint, hết nháy (6); năm footer động, menu sidebar sửa được trong admin, "Last updated" của page lấy từ CMS (7); email ở contact không còn nằm nguyên văn trong HTML (8).

**Kiểm chứng (2026-12-04), so với https://dafuklab.xyz trong Chrome:** đo vị trí, kích thước, màu, font, opacity của mọi phần tử có chữ, ở 1440px và 375px, dark và light.

- Trang chủ, contact, 404, light mode (about), mobile (`/`, `/about`, `/contact`, 404): **khớp từng pixel**, chỉ khác ở các chỗ cố ý đổi.
- Khác biệt cố ý: ngày "what's new" `20260105` → `2026.01.05`; mô tả project mới dài hơn (3 dòng); "Last updated" của about lấy từ `updatedAt`; body bài viết là rich text.
- Tương tác: theme toggle + lưu localStorage + không nháy khi reload; dismiss banner; BACK/TOP; email ghép đúng `mailto:`; sidebar sticky ở mobile, không tràn ngang.
- `astro check`: 0 lỗi. `npm run build` + `wrangler deploy --dry-run` OK.

**Còn lại (làm cùng Phase 6):**

- [ ] Chạy axe (accessibility) trên các trang.
- [ ] Viết test visual regression tự động (Playwright) thay cho bước so tay ở trên, nếu muốn giữ về lâu dài.
- Ghi chú: `public/assets/icon.svg` có `@import` Google Fonts bên trong (có từ bản cũ). Trình duyệt không tải tài nguyên ngoài trong favicon SVG nên vô hại.

### Phase 4 – Migrate content ✅ (gộp vào seed)

Vì chỉ có 1 post + 1 project + about, toàn bộ nội dung được đưa **thẳng vào seed** (`content` trong `seed/seed.json`). Khi chạy setup wizard trên preview/production, chọn **có** nạp nội dung mẫu (*include sample content*) là có ngay nội dung thật.

- [x] `hello-world`: title đã bỏ khoảng trắng thừa, `preview` → `excerpt`, body → Portable Text, category `random`, byline Phuc Le.
- [x] Project `personal-blog` (description cập nhật: Astro + EmDash trên Cloudflare Workers).
- [x] Trang `about` (paragraph có bold, heading, bullet list). Dòng "Last updated" bỏ, thay bằng `updatedAt` của page.
- [ ] **Sau khi chạy wizard trên mỗi môi trường:** lùi ngày publish của `hello-world` về 2026-01-05. Seed không đặt được ngày (luôn gán thời điểm nạp), nhưng API publish nhận `publishedAt`. Làm trong admin hoặc gọi API:
  ```http
  POST /_emdash/api/content/posts/hello-world/publish
  { "publishedAt": "2026-01-05T09:00:00+07:00" }
  ```
  (đã thử ở local: `publishedAt` → `2026-01-05T02:00:00Z`).
- Ảnh giao diện (`icon.svg`, `poster.svg`) đã ở `public/assets/`. Ảnh trong bài sau này upload qua Media (R2).
- Bài mới về sau: viết trong admin, không cần script import markdown.

### Phase 5 – Deploy Cloudflare (~0.5–1 ngày)

Vì `dafuklab.xyz` đang phục vụ bản Angular và passkey gắn với hostname, deploy chia làm 2 môi trường:

| Môi trường | URL | D1 / R2 | Mục đích |
|---|---|---|---|
| `preview` | `dafuklab-preview.<account>.workers.dev` | `dafuklab-preview` / `dafuklab-media-preview` | Test toàn bộ (wizard, nhập thử bài, so theme). Admin ở đây là admin "nháp" |
| production | `https://dafuklab.xyz` (+ `www` redirect) | `dafuklab` / `dafuklab-media` | DB sạch, wizard chạy **trên domain thật** |

**Bước 5.1 – Preview ✅ (2026-12-04)** → https://dafuklab-preview.df68.workers.dev

Cách làm thực tế: key được ghi thẳng vào một file JSON tạm nằm ngoài repo (không in ra), rồi upload **cùng lần deploy đầu tiên**. Nhờ vậy Worker không bao giờ chạy mà thiếu key, và không cần `secret put` lên một Worker chưa tồn tại:

```bash
npx emdash secrets generate > <file tạm ngoài repo>       # rồi bọc thành {"EMDASH_ENCRYPTION_KEY":"..."}
npm run build:preview
npx wrangler deploy --secrets-file <file tạm>.json
# xoá file tạm sau khi deploy (Cloudflare đã giữ secret)
```

- [x] Lần deploy đầu tự tạo KV `dafuklab-preview-session`, D1 `dafuklab-preview`, R2 `dafuklab-media-preview`, Durable Object `EmDashRoom`. `wrangler.jsonc` không bị sửa.
- [x] Wizard đã chạy (nạp nội dung từ seed, passkey), ngày `hello-world` đã lùi về 2026-01-05.
- [x] Kiểm tra: `/`, `/post/hello-world`, `/about`, `/project`, `/contact`, `/rss.xml` → 200; path sai → 404; admin đòi đăng nhập; ngày hiện `2026.01.05` ở home, bài viết, RSS.
- Lần sau chỉ cần `npm run deploy:preview` (secret giữ nguyên giữa các lần deploy).

**Bước 5.2 + 5.3 – Production + cutover ✅ (2026-12-04)** → https://dafuklab.xyz

- [x] `wrangler.jsonc`: bật `routes` (custom domain `dafuklab.xyz`) + `vars.EMDASH_SITE_URL` ở top-level (preview không kế thừa).
- [x] Cloudflare Access chặn `/_emdash/admin*` (team `phuc4real.cloudflareaccess.com`), bật **trước** khi deploy, nên không ai chen vào wizard được.
- [x] Gỡ `dafuklab.xyz` khỏi Pages project `personal-blog` + xoá CNAME, rồi `npx wrangler deploy --secrets-file …` (key production mới, file tạm đã xoá). Deploy tự tạo KV `dafuklab-session`, D1 `dafuklab`, R2 `dafuklab-media`, gắn custom domain.
- [x] Wizard trên domain thật (nội dung từ seed, passkey), lùi ngày `hello-world` về 2026-01-05.
- [x] Kiểm tra: mọi route 200, path sai → 404 thật, canonical/`og:url` = `https://dafuklab.xyz/…`, RSS đúng ngày. So với bản Angular (vẫn còn ở `personal-blog-9u2.pages.dev`): chỉ khác ở các chỗ cố ý đổi.
- [x] Sửa sau khi lên production: số "404" bị đậm 1.0 thay vì 0.8 vì **thứ tự CSS khi build production khác lúc dev** (hai rule cùng specificity). Đã tăng specificity cho rule đó, redeploy.
- `www.dafuklab.xyz` không có DNS (bản cũ cũng không). Muốn có thì thêm route custom domain `www` + redirect về apex.

Phần dưới là kế hoạch gốc, giữ lại để tham khảo.

**Bước 5.2 – Chuẩn bị production (kế hoạch gốc):**

```jsonc
// wrangler.jsonc (top-level = production)
"routes": [
  { "pattern": "dafuklab.xyz", "custom_domain": true }
  // tuỳ chọn: { "pattern": "www.dafuklab.xyz", "custom_domain": true } + redirect www → apex
],
"vars": { "EMDASH_SITE_URL": "https://dafuklab.xyz" }
```

- [ ] Tạo key production **mới** (khác preview) và upload bằng `npx wrangler deploy --secrets-file …` ở lần deploy đầu (giống 5.1).
- [ ] (Khuyến nghị) Tạo Cloudflare Access app (Zero Trust Free, ≤50 user) chặn `dafuklab.xyz/_emdash/admin*`, chỉ cho email của ông vào. Như vậy không ai chen vào setup wizard trong lúc cutover, và admin có thêm một lớp bảo vệ lâu dài.

**Bước 5.3 – Cutover (downtime vài phút):**

1. Dashboard → **Workers & Pages → Pages project `personal-blog`** → **Custom domains** → gỡ `dafuklab.xyz` (chỉ gỡ domain, không xóa project). Sau đó vào **DNS** của zone `dafuklab.xyz` kiểm tra: nếu còn record `CNAME dafuklab.xyz → personal-blog-9u2.pages.dev` thì xóa đi, vì Worker custom domain sẽ báo lỗi nếu hostname đã có DNS record. Làm tương tự cho `www` nếu có.
2. `npx wrangler deploy` (production): Wrangler tạo D1/R2/KV và gắn custom domain `dafuklab.xyz` vào Worker.
3. **Ngay lập tức** mở `https://dafuklab.xyz/_emdash/admin` → setup wizard → tạo admin, đăng ký **≥ 2 passkey** (VD: Windows Hello + điện thoại / security key).
4. Trong wizard chọn **nạp nội dung mẫu** (nội dung thật nằm trong seed), lùi ngày `hello-world` về 2026-01-05 (Phase 4), rồi kiểm tra `/`, `/post/hello-world`, `/about`, `/project`, `/contact`, 404.
5. **Rollback** nếu có sự cố: gỡ custom domain khỏi Worker (Workers → `dafuklab` → Settings → Domains & Routes) rồi gắn lại vào Pages project `personal-blog` (Pages tự tạo lại CNAME). Bản Angular cuối vẫn còn trong deployment history của Pages, không cần build lại.

**Email đăng nhập (tuỳ chọn):** magic link cần email provider – plugin `cloudflareEmail` (cần sender domain trên Cloudflare Email Sending + binding `send_email`) hoặc SMTP. Có thể bỏ qua nếu chỉ dùng passkey, nhưng khi đó mất hết passkey = phải reset auth qua DB. Phương án thay thế: bảo vệ `/_emdash/admin` bằng **Cloudflare Access** (`access({ teamDomain, audienceEnvVar })`).

**CI/CD với GitHub Actions** (`.github/workflows/deploy.yml`):

- Trigger: push vào **`release`** → deploy production; push vào `main` → deploy `--env preview` (optional).
- Steps: `npm ci` → `npm run build` → `npx emdash migrate --status` → `npx emdash migrate` → `npx wrangler deploy` → `npx emdash migrate --check`.
- Secrets/vars: `CLOUDFLARE_API_TOKEN` (quyền Workers Scripts Edit + D1 Edit + R2), `CLOUDFLARE_ACCOUNT_ID`, `D1_DATABASE_ID`.
- Đặt `migrations.runtime: 'check'` để migration chỉ chạy qua CI, không tự chạy ở request đầu tiên.
- Lựa chọn thay thế đơn giản hơn: **Workers Builds**. Trên Worker `dafuklab` → Settings → Builds → connect cùng repo GitHub, production branch = `release`, deploy command `npx wrangler deploy`. Cách này giống trải nghiệm Pages hiện tại. Nhược điểm là không chạy được bước `emdash migrate` trước deploy, nên phải để `migrations.runtime: 'auto'` (blog nhỏ thì chấp nhận được). **Đề xuất: dùng Workers Builds cho đơn giản**, chuyển sang GitHub Actions khi cần kiểm soát migration.
- Thứ tự an toàn: chỉ connect Workers Builds **sau** khi đã tắt auto-deploy của Pages, để 1 push vào `release` không kích hoạt cả hai.

**Preview environment:** khai báo D1/R2 riêng trong `env.preview` của `wrangler.jsonc` (env **không** kế thừa binding từ top-level), deploy bằng `npm run deploy:preview` (env được chọn lúc build, xem ghi chú Phase 1). Không gắn `routes` cho preview.

**Giới hạn Workers Free cần để ý:**

- **CPU 10ms/request**: SSR Astro + query D1 có thể chạm ngưỡng. Giảm thiểu: bật cache (`Astro.cache.set(cacheHint)`), giới hạn số post mỗi trang, không render ảnh qua Images mỗi request. Theo dõi lỗi `exceeded CPU` bằng `wrangler tail`. Nếu thường xuyên vượt thì lên Paid ($5/tháng).
- **100k request/ngày**, **D1 5M rows read/ngày**, **KV 1.000 writes/ngày** (session admin dùng KV, nên đủ cho 1 người).
- **Cron trigger** `* * * * *` (scheduled publishing) vẫn dùng được trên Free.

**Bước 5.4 – CI/CD ✅ (2026-12-04)**

- [x] Merge `feat/emdash-migration` → `main` → `release` (`1678a36`), push lên GitHub.
- [x] Tắt auto-deploy của Pages project `personal-blog` (production + preview) và huỷ các build bị xếp hàng do lần push merge. Bản Angular vẫn ở `personal-blog-9u2.pages.dev` để rollback.
- [x] Workers Builds trên Worker `dafuklab`: repo `phuc4real/personal-blog`, branch `release`, build `npm run build`, deploy `npx wrangler deploy`, tắt build cho nhánh khác.

**Cách deploy hằng ngày:**

- Code: merge vào `release` → Workers Builds tự build + deploy production.
- Nội dung: viết trong `https://dafuklab.xyz/_emdash/admin`, không cần deploy.
- Preview: `npm run deploy:preview` (deploy tay lên `dafuklab-preview.df68.workers.dev`, DB riêng).
- Rollback code: dashboard → Worker `dafuklab` → Deployments → chọn version cũ, hoặc `npx wrangler rollback`.

### Phase 6 – SEO, hiệu năng, vận hành (~0.5 ngày)

**Đã làm (2026-12-04):**

- [x] `sitemap.xml` + `robots.txt`: EmDash tự phục vụ (index → `sitemap-posts.xml`, `sitemap-pages.xml`; robots chặn `/_emdash/`, sửa được trong admin → SEO). Không tự viết lại. Các trang tĩnh (`/`, `/project`, `/contact`) không có trong sitemap, chấp nhận vì trang nào cũng link tới.
- [x] **Workers Cache**: `cache: { provider: cacheCloudflare() }` + `routeRules` (`maxAge: 3600, swr: 86400`) cho `/`, `/post/[slug]`, `/[slug]`, `/project`, `/contact`. Layout đăng ký cache hint của menu và site settings. Cache trúng thì Worker không chạy (không CPU, không query D1). Publish/sửa nội dung purge theo tag; mỗi lần deploy bắt đầu với cache trống (key gồm version). Người đăng nhập / preview không bị cache (EmDash tự loại).
- [x] `Server-Timing` bị gỡ khỏi trang public: `src/worker.ts` kế thừa `EmDashWorker` và xoá header (giữ cho `/_emdash/`).
- [x] **Sự cố + sửa:** `routes` ở top-level **được kế thừa** sang `env.preview` (khác với bindings/vars). Hai lần `deploy:preview` lúc 14:28–14:30 UTC đã chuyển custom domain `dafuklab.xyz` sang Worker `dafuklab-preview` (~5 phút site đọc DB preview, nội dung giống nhau, admin vẫn sau Access). Đã sửa: `env.preview` có `"routes": []`, `"workers_dev": true`; production `"workers_dev": false`; redeploy production để lấy lại domain, kiểm chứng bằng dữ liệu khác nhau giữa 2 DB. **Bài học:** luôn `grep routes dist/server/wrangler.json` trước khi deploy preview.

- [x] **Lighthouse 12 (2026-12-04), production, 5 trang × mobile/desktop:** accessibility **100** (gồm toàn bộ rule axe-core), performance **95–99** (LCP mobile 1.8–2.1 s, desktop 0.7–0.9 s, CLS ≈ 0, TBT ≤ 50 ms).
  - SEO 54–66: **mọi trang có `noindex, nofollow`** vì site tạo qua wizard mặc định ở chế độ *staging*. Đã **Go live** trên production (preview giữ staging) → chạy lại: **SEO 100** trên cả 10 lần đo; accessibility 100; performance 88–99 (dao động theo TTFB). Đổi setting đã purge cache ngay (không phải chờ hết `maxAge`), xác nhận purge theo tag hoạt động.
  - Đã sửa: link "MORE" ở home có chữ mô tả (ẩn, cho screen reader) thay `aria-label`; nhãn logo chứa chữ đang hiển thị ("phuc le, home").
  - Không sửa: best practices 81–82 do script Cloudflare tự chèn (`/cdn-cgi/challenge-platform`, Bot Fight Mode / JS detections) dùng API deprecated; TTFB dao động 90 ms–2,6 s do cache theo từng data center.
- Bỏ (theo quyết định 2026-12-04): backup D1 tự động bằng GitHub Action, thêm `www.dafuklab.xyz`.

**Còn lại:**

- [ ] Theo dõi: `wrangler tail`, `npx emdash doctor`, Workers Analytics; để ý limit Free plan (100k request/ngày, CPU 10ms, D1 5M rows read/ngày).
- [ ] Visual regression tự động phải chạy trên **bản build production** (`npm run build && wrangler dev` hoặc preview), không chỉ dev server: thứ tự CSS khác nhau giữa hai chế độ.

### Phase 7 – Cleanup ✅ (2026-12-04)

- [x] Xoá `legacy/` (toàn bộ app Angular, kèm `angular.json`, các `tsconfig.*`, deps Angular). Code cũ vẫn xem được bằng `git show angular-final:<path>`; comment "Ported verbatim from …" trong `src/` đã trỏ sang cú pháp này.
- [x] `.vscode/` (launch/tasks/extensions) chuyển sang Astro; `.github/copilot-instructions.md` trỏ về `AGENTS.md`.
- [x] `AGENTS.md` viết lại theo site thật (thay phần mô tả template mặc định của EmDash): file chính, rule cache, rule theme, môi trường và bài học `routes` của preview.
- [x] `README.md` viết lại: stack, chạy local, viết bài, deploy, rollback.
- [x] Redirect: không cần (giữ nguyên `/post/{slug}`, `/about`, `/project`, `/contact`).
- [x] Merge vào `main` → `release` (Bước 5.4); Pages project đã xoá; nhánh `feat/emdash-migration` xoá sau khi merge bước dọn dẹp này.
- [x] Xoá Worker preview `dafuklab-preview` (không dùng nữa) + `env.preview`, script `build:preview`/`deploy:preview`, `cross-env`. Kiểm tra giao diện bản build production bằng `npm run build && npm run preview` (workerd local).
- Bỏ: custom domain cho R2 (`publicUrl`). Ảnh đã đi qua Workers Cache, bucket giữ private (ảnh của bài nháp không lộ). Xem lại nếu traffic ảnh lớn; nên làm trước khi có nhiều ảnh vì URL ảnh có thể nằm trong nội dung.

---

## 4. Rủi ro & lưu ý

| Rủi ro | Giảm thiểu |
|---|---|
| Đổi seed sau khi đã setup **không** đổi schema production | Đổi schema qua admin hoặc `npx emdash schema …`; sync ngược bằng `emdash export-seed` |
| Xóa field = mất data cột đó | Backup D1 trước mọi thay đổi schema |
| Mất passkey duy nhất | ≥ 2 passkey, hoặc cấu hình email / Cloudflare Access |
| Người lạ chiếm admin nếu deploy mà chưa chạy wizard | Chạy wizard ngay sau deploy đầu tiên; hoặc bật Cloudflare Access trước |
| `worker_loaders` trong template làm deploy lỗi trên Free plan | Bỏ binding + `sandboxRunner` (Phase 1) |
| Vượt CPU 10ms của Free plan | Cache, giảm query; theo dõi `wrangler tail`; lên Paid nếu cần |
| Theme bị lệch sau khi port | Copy CSS nguyên văn + visual regression với baseline từ production (mục 2.5) |
| Cutover lỗi trên domain thật | Giữ Pages project `personal-blog`, rollback bằng cách gắn lại custom domain |
| Version `@emdash-cms/cloudflare` lệch `emdash` | Luôn upgrade cùng nhau (`npx upgrade-emdash@latest`) |
| Template/doc của EmDash thay đổi nhanh | Đối chiếu `wrangler.jsonc` sinh ra với docs.emdashcms.com tại thời điểm làm |

## 5. Ước lượng tổng

~5–7 ngày công (phần lớn là port UI ở Phase 3). Content migration gần như không tốn gì vì mới có 1 bài.

## 6. Tham khảo

- EmDash docs – Deploy to Cloudflare: https://docs.emdashcms.com/deployment/cloudflare/
- Cloudflare Workers – EmDash guide: https://developers.cloudflare.com/workers/framework-guides/web-apps/emdash/
- Querying content: https://docs.emdashcms.com/guides/querying-content/
- Schema evolution: https://docs.emdashcms.com/deployment/schema-evolution/
- Core migrations (CI workflow): https://docs.emdashcms.com/deployment/core-migrations/
- GitHub: https://github.com/emdash-cms/emdash
- Nên đọc thêm trước khi làm: `/concepts/collections/`, `/themes/seed-files/`, `/reference/cli/`, `/migration/content-import/`, `/guides/authentication/` trên docs.emdashcms.com
