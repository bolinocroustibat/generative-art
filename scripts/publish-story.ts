// Publishes an image or a video as an Instagram story through the Instagram API with Unified Login.
// Usage: bun scripts/publish-story.ts [--dry-run]
// Environment: IG_USER_ID (the Instagram account id, from /me/assigned_instagram_accounts),
// IG_ACCESS_TOKEN (a system user access token, which does not expire), and STORY_MEDIA_URL, a
// public HTTPS URL of a JPEG or an MP4: Instagram downloads the file itself.
// --dry-run creates the media container and waits until it is ready, but does not publish it.
// Prints the published media id.

const API = "https://graph.facebook.com/v27.0"
const POLL_MS = 5000
// Instagram takes longer to process a video than an image
const TIMEOUT_MS = 600_000

const required = (name: string): string => {
	const value = process.env[name]
	if (!value) {
		console.error(`${name} is not set`)
		process.exit(2)
	}
	return value
}

const userId = required("IG_USER_ID")
const token = required("IG_ACCESS_TOKEN")
const mediaUrl = required("STORY_MEDIA_URL")
const isVideo = new URL(mediaUrl).pathname.endsWith(".mp4")
const dryRun = process.argv.includes("--dry-run")

const call = async (
	method: "GET" | "POST",
	endpoint: string,
	params: Record<string, string>,
): Promise<Record<string, unknown>> => {
	const query = new URLSearchParams({ ...params, access_token: token })
	const response = await fetch(`${API}/${endpoint}?${query}`, { method })
	const body = (await response.json()) as Record<string, unknown>
	if (!response.ok || body.error) {
		throw new Error(
			`${method} ${endpoint}: ${JSON.stringify(body.error ?? body)}`,
		)
	}
	return body
}

const container = await call("POST", `${userId}/media`, {
	media_type: "STORIES",
	...(isVideo ? { video_url: mediaUrl } : { image_url: mediaUrl }),
})
const containerId = String(container.id)
console.error(`Container ${containerId}`)

const deadline = Date.now() + TIMEOUT_MS
for (;;) {
	const { status_code: status } = await call("GET", containerId, {
		fields: "status_code",
	})
	if (status === "FINISHED") break
	if (status === "ERROR" || status === "EXPIRED") {
		throw new Error(`Container ${containerId}: ${status}`)
	}
	if (Date.now() > deadline) {
		throw new Error(
			`Container ${containerId} still ${status} after ${TIMEOUT_MS / 60_000} min`,
		)
	}
	await new Promise((resolve) => setTimeout(resolve, POLL_MS))
}

if (dryRun) {
	console.error("Dry run: container ready, not published")
	process.exit(0)
}

const published = await call("POST", `${userId}/media_publish`, {
	creation_id: containerId,
})
console.log(String(published.id))
