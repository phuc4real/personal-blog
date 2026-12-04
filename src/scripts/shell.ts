/**
 * Client behaviour for the page shell, ported from the Angular
 * PageShellComponent and RevealOnScrollDirective.
 */

type Theme = "dark" | "light";

function currentTheme(): Theme {
	return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

function syncToggle(button: HTMLElement, theme: Theme): void {
	button.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} mode`);
	button.setAttribute("aria-pressed", String(theme === "dark"));
}

function initThemeToggle(): void {
	const button = document.querySelector<HTMLElement>("[data-theme-toggle]");
	if (!button) return;
	syncToggle(button, currentTheme());
	button.addEventListener("click", () => {
		const next: Theme = currentTheme() === "light" ? "dark" : "light";
		document.documentElement.setAttribute("data-theme", next);
		try {
			localStorage.setItem("theme", next);
		} catch {
			// Storage can be blocked (private mode); the toggle still works for this page.
		}
		syncToggle(button, next);
	});
}

/** True when the previous page in this tab was on this site. */
function cameFromThisSite(): boolean {
	try {
		return document.referrer !== "" && new URL(document.referrer).origin === location.origin;
	} catch {
		return false;
	}
}

function initCorners(): void {
	// BACK steps back inside the blog; a visitor who landed here from a search
	// or a shared link goes to the home page instead of leaving the site.
	document.querySelector("[data-go-back]")?.addEventListener("click", () => {
		if (cameFromThisSite() && history.length > 1) history.back();
		else location.assign("/");
	});

	const top = document.querySelector<HTMLElement>("[data-scroll-top]");
	if (!top) return;
	top.addEventListener("click", () => {
		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
	});
	// TOP only makes sense when there is somewhere to scroll back from.
	const sync = () => {
		top.hidden = document.documentElement.scrollHeight <= window.innerHeight * 1.25;
	};
	sync();
	window.addEventListener("resize", sync, { passive: true });
	window.addEventListener("load", sync, { once: true });
}

/** Each element fades in once, the first time it scrolls into view. */
function initReveal(): void {
	const elements = document.querySelectorAll<HTMLElement>(".reveal-on-scroll:not(.is-visible)");
	if (elements.length === 0) return;

	if (!("IntersectionObserver" in window)) {
		elements.forEach((el) => el.classList.add("is-visible"));
		return;
	}

	// Anything already on screen at load is shown straight away: content
	// above the fold must never wait for an observer callback.
	const pending: HTMLElement[] = [];
	elements.forEach((el) => {
		const rect = el.getBoundingClientRect();
		if (rect.top < window.innerHeight && rect.bottom > 0) el.classList.add("is-visible");
		else pending.push(el);
	});
	if (pending.length === 0) return;

	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (entry.isIntersecting) {
					entry.target.classList.add("is-visible");
					observer.unobserve(entry.target);
				}
			}
		},
		{ threshold: 0.1, rootMargin: "0px 0px -5% 0px" },
	);
	pending.forEach((el) => observer.observe(el));
}

/** Status panel clock: the author's local time (the HTML is cached, so it is filled in here). */
function initClock(): void {
	const clock = document.querySelector<HTMLElement>("[data-clock]");
	if (!clock) return;
	const format = new Intl.DateTimeFormat("en-GB", {
		timeZone: "Asia/Ho_Chi_Minh",
		hour: "2-digit",
		minute: "2-digit",
		hour12: false,
	});
	const tick = () => {
		clock.textContent = format.format(new Date());
	};
	tick();
	setInterval(tick, 30_000);
}

export function initShell(): void {
	initThemeToggle();
	initCorners();
	initReveal();
	initClock();
}
