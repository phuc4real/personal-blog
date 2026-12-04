import { getSiteSettingsWithCacheHint } from "emdash";

/** Fallbacks used until (or unless) the site settings say otherwise. */
export const SITE_DEFAULTS = {
	title: "phuc le's blog",
	description: "phuc le's blog",
	author: "phuc4real",
	timeZone: "Asia/Ho_Chi_Minh",
} as const;

/** Suffix for page titles, matching the Angular routes ("About | phuc le"). */
export const TITLE_SUFFIX = "phuc le";

export function pageTitle(title: string): string {
	return `${title} | ${TITLE_SUFFIX}`;
}

/**
 * Title, tagline and timezone from the site settings. `cacheHint` lets a
 * cached route be purged when the settings change in the admin.
 */
export async function getSiteIdentity() {
	const { data: settings, cacheHint } = await getSiteSettingsWithCacheHint();
	return {
		cacheHint,
		title: settings?.title || SITE_DEFAULTS.title,
		tagline: settings?.tagline || "",
		timeZone: settings?.timezone || SITE_DEFAULTS.timeZone,
	};
}

/**
 * One date format for the whole site: 2026.01.05.
 * (The Angular home page mixed "20260105" and "2026.01.05".)
 */
export function formatDate(
	date: Date | null | undefined,
	timeZone: string = SITE_DEFAULTS.timeZone,
): string {
	if (!date || Number.isNaN(date.getTime())) return "";
	const parts = new Intl.DateTimeFormat("en-CA", {
		timeZone,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).formatToParts(date);
	const get = (type: Intl.DateTimeFormatPartTypes) =>
		parts.find((p) => p.type === type)?.value ?? "";
	return `${get("year")}.${get("month")}.${get("day")}`;
}

/** ISO date (YYYY-MM-DD) for <time datetime> and "Last updated" lines. */
export function isoDate(
	date: Date | null | undefined,
	timeZone: string = SITE_DEFAULTS.timeZone,
): string {
	return formatDate(date, timeZone).replaceAll(".", "-");
}
