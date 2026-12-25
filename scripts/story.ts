// Renders the picture of the day for an Instagram story: a random algorithm, 1080 x 1920 JPEG,
// with a band at the bottom ("Algorithm of the day #N" and the explorer's URL for it).
// Usage: bun scripts/story.ts [--algorithm <id>] [--site <url>]
// The site defaults to the SITE_URL environment variable. Prints a JSON line on stdout:
// { "algorithm", "number", "date", "file" }.
// Picks among the algorithms whose last smoke test passed (scripts/smoke-results.json), and tries
// another one when a render fails, up to three times.

import { readFileSync } from "node:fs"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { launchBrowser, renderAlgorithm, root, startServer } from "./render.ts"

// Story #1 is the one posted on this day
const START_DATE = "2026-12-25"
const ATTEMPTS = 3
// Rendered at 540 x 960 CSS pixels with a device scale factor of 2: 1080 x 1920, 9:16
const VIEWPORT = { width: 540, height: 960 }
const SCALE = 2
const STORY = { width: 1080, height: 1920 }

// TeX Gyre Heros (a free Helvetica clone, GUST Font License in scripts/fonts/), embedded so the
// story looks the same on every machine
const font = (file: string): string =>
	`data:font/otf;base64,${readFileSync(path.join(root, "scripts", "fonts", file)).toString("base64")}`
const FONT_REGULAR = font("texgyreheros-regular.otf")
const FONT_BOLD = font("texgyreheros-bold.otf")

const option = (name: string): string | undefined => {
	const args = process.argv.slice(2)
	const index = args.indexOf(name)
	return index === -1 ? undefined : args[index + 1]
}

const site = (option("--site") ?? process.env.SITE_URL ?? "").replace(/\/$/, "")
if (!site) {
	console.error("Give the site's URL with --site <url> or SITE_URL")
	process.exit(2)
}

const date = new Date().toISOString().slice(0, 10)
const number = Math.max(
	1,
	Math.round((Date.parse(date) - Date.parse(START_DATE)) / 86_400_000) + 1,
)

const passing = (): string[] => {
	const results = JSON.parse(
		readFileSync(path.join(root, "scripts", "smoke-results.json"), "utf8"),
	) as Record<string, { status: string }>
	return Object.entries(results)
		.filter(([, record]) => record.status === "ok")
		.map(([id]) => id)
}

const forced = option("--algorithm")
const pool = passing()
const candidates = forced
	? [forced]
	: Array.from(
			{ length: ATTEMPTS },
			() => pool[Math.floor(Math.random() * pool.length)] ?? "",
		)

const escapeHtml = (text: string): string =>
	text
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")

// The picture fills the story when it is 9:16. A sketch with a fixed canvas size is centered on a
// blurred, enlarged copy of itself. The labels, yellow on solid black, stay above the bottom
// 250 px, where Instagram puts its reply bar.
const storyHtml = (png: Buffer, algorithm: string): string => {
	const image = `data:image/png;base64,${png.toString("base64")}`
	const url = `${site}?algorithm=${algorithm}`.replace(/^https?:\/\//, "")
	return `<!doctype html>
<html><head><style>
	@font-face { font-family: "Heros"; font-weight: 400; src: url(${FONT_REGULAR}); }
	@font-face { font-family: "Heros"; font-weight: 700; src: url(${FONT_BOLD}); }
	* { margin: 0; box-sizing: border-box; }
	body { width: ${STORY.width}px; height: ${STORY.height}px; position: relative; overflow: hidden;
		background: #000; font-family: "Heros", sans-serif; color: #ffe600; }
	.backdrop, .picture { position: absolute; inset: 0; width: 100%; height: 100%; }
	.backdrop { object-fit: cover; filter: blur(40px) brightness(0.7); transform: scale(1.1); }
	.picture { object-fit: contain; }
	.labels { position: absolute; left: 72px; right: 72px; bottom: 270px;
		display: flex; flex-direction: column; align-items: flex-start; }
	.labels div { background: #000; }
	.title { font-size: 52px; font-weight: 700; letter-spacing: -0.02em; line-height: 1;
		padding: 22px 26px 20px; }
	.url { font-size: 28px; font-weight: 400; line-height: 1.2; padding: 12px 26px 16px;
		max-width: 100%; overflow-wrap: anywhere; }
</style></head><body>
	<img class="backdrop" src="${image}">
	<img class="picture" src="${image}">
	<div class="labels">
		<div class="title">Algorithm of the day #${number}</div>
		<div class="url">${escapeHtml(url)}</div>
	</div>
</body></html>`
}

const { baseUrl, server } = await startServer()
const browser = await launchBrowser()
let output: { algorithm: string; file: string } | undefined
try {
	for (const algorithm of candidates) {
		const render = await renderAlgorithm(
			browser,
			baseUrl,
			algorithm,
			VIEWPORT,
			SCALE,
		)
		if (!render.ok) {
			console.error(`FAIL  ${algorithm}: ${render.reason}`)
			continue
		}
		const page = await browser.newPage({ viewport: STORY })
		await page.setContent(storyHtml(render.png, algorithm), {
			waitUntil: "load",
		})
		await page.evaluate(() => document.fonts.ready)
		const jpeg = await page.screenshot({ type: "jpeg", quality: 90 })
		await page.close()
		const dir = path.join(root, "output", "_story")
		await mkdir(dir, { recursive: true })
		const file = path.join(dir, `${date}.jpg`)
		await writeFile(file, jpeg)
		output = { algorithm, file }
		break
	}
} finally {
	await browser.close()
	await server?.close()
}

if (!output) {
	console.error("No algorithm rendered")
	process.exit(1)
}
console.log(JSON.stringify({ ...output, number, date }))
process.exit(0)
