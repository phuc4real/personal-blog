import cloudflare from "@astrojs/cloudflare";
import { cacheCloudflare } from "@astrojs/cloudflare/cache";
import react from "@astrojs/react";
import { d1, r2 } from "@emdash-cms/cloudflare";
import { defineConfig, fontProviders } from "astro/config";
import emdash from "emdash/astro";

export default defineConfig({
	site: "https://dafuklab.xyz",
	output: "server",
	// Scope component styles with an attribute selector, like Angular's emulated
	// encapsulation ([_ngcontent-*]), so page styles keep beating same-named
	// global classes (.empty-state, .empty-title, ...) exactly as before.
	scopedStyleStrategy: "attribute",
	adapter: cloudflare(),
	// Workers Cache in front of the Worker: a cache hit runs no code and no D1
	// query. Pages register EmDash cache hints (tags), so publishing or editing
	// content, menus or settings purges what it touches. Every deploy starts
	// with an empty cache (the cache key includes the Worker version).
	// Signed-in and preview requests are never cached (EmDash opts them out).
	cache: { provider: cacheCloudflare() },
	routeRules: {
		"/": { maxAge: 3600, swr: 86400 },
		"/post/[slug]": { maxAge: 3600, swr: 86400 },
		"/[slug]": { maxAge: 3600, swr: 86400 },
		"/project": { maxAge: 3600, swr: 86400 },
		"/contact": { maxAge: 3600, swr: 86400 },
	},
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	integrations: [
		react(),
		emdash({
			database: d1({ binding: "DB", session: "auto", coalesce: true }),
			storage: r2({ binding: "MEDIA" }),
		}),
	],
	fonts: [
		{
			// Logo font (the glitch "PHUC LE" mark). Self-hosted by Astro at build
			// time, so the site no longer calls fonts.googleapis.com.
			provider: fontProviders.google(),
			name: "Audiowide",
			cssVariable: "--font-audiowide",
			weights: [400],
			subsets: ["latin"],
			fallbacks: ["sans-serif"],
		},
		{
			// Headings. Clipped corners echo the Audiowide glitch logo.
			provider: fontProviders.google(),
			name: "Chakra Petch",
			cssVariable: "--font-chakra",
			weights: [600, 700],
			subsets: ["latin", "vietnamese"],
			fallbacks: ["sans-serif"],
		},
		{
			// Terminal voice: prompt line, dates, [back]/[top], code.
			provider: fontProviders.google(),
			name: "Share Tech Mono",
			cssVariable: "--font-terminal-face",
			weights: [400],
			subsets: ["latin"],
			fallbacks: ["monospace"],
		},
	],
	devToolbar: { enabled: false },
});
