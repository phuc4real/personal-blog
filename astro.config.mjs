import cloudflare from "@astrojs/cloudflare";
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
	],
	devToolbar: { enabled: false },
});
