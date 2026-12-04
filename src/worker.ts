import { EmDashWorker } from "@emdash-cms/cloudflare/worker";

export { EmDashRoom, EmDashRoomSite, PluginBridge } from "@emdash-cms/cloudflare/worker";

/**
 * EmDash always adds a Server-Timing header (DB time, query count, cache
 * hits). Useful in the admin, but on public pages it only tells visitors how
 * the site works inside, so it is removed there. Routes under /_emdash/
 * (admin and API, behind Cloudflare Access) keep it for debugging.
 */
export default class SiteWorker extends EmDashWorker {
	override async fetch(request: Request): Promise<Response> {
		const response = await super.fetch(request);
		if (response.status === 101 || !response.headers.has("Server-Timing")) return response;
		if (new URL(request.url).pathname.startsWith("/_emdash/")) return response;

		const headers = new Headers(response.headers);
		headers.delete("Server-Timing");
		return new Response(response.body, {
			status: response.status,
			statusText: response.statusText,
			headers,
		});
	}
}
