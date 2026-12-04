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

function initCorners(): void {
	document.querySelector("[data-go-back]")?.addEventListener("click", () => history.back());
	document.querySelector("[data-scroll-top]")?.addEventListener("click", () => {
		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
	});
}

/** Same thresholds as the Angular directive; each element reveals once. */
function initReveal(): void {
	const elements = document.querySelectorAll<HTMLElement>(".reveal-on-scroll:not(.is-visible)");
	if (elements.length === 0) return;

	if (!("IntersectionObserver" in window)) {
		elements.forEach((el) => el.classList.add("is-visible"));
		return;
	}

	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (entry.isIntersecting) {
					entry.target.classList.add("is-visible");
					observer.unobserve(entry.target);
				}
			}
		},
		{ threshold: 0.18, rootMargin: "0px 0px -10% 0px" },
	);
	elements.forEach((el) => observer.observe(el));
}

export function initShell(): void {
	initThemeToggle();
	initCorners();
	initReveal();
}
