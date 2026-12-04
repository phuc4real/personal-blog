/**
 * Inline style for a `.reveal-on-scroll` element, replacing the Angular
 * `appRevealOnScroll [revealDelay] [revealDistance]` inputs.
 *
 *   <h1 class="title reveal-on-scroll" style={reveal(70)}>
 */
export function reveal(delayMs = 0, distance = "18px"): string {
	return `--reveal-delay: ${delayMs}ms; --reveal-distance: ${distance}`;
}
