// Renders the story of the day for Instagram: a random algorithm, 1080 x 1920, with a band at the
// bottom ("Algorithm of the day #N" and the explorer's URL for it), as an 8-second MP4 of a moving
// version (H.264, through ffmpeg) or a JPEG of a still.
// Usage: bun scripts/story.ts [--mode motion|mixed] [--algorithm <id>] [--still] [--site <url>]
// The mode defaults to the STORY_MODE environment variable, else motion:
// - motion: picks among the moving versions whose last smoke test passed
//   (scripts/smoke-results.json) and records one; a failed recording moves on to another moving
//   version, up to three different ones, and the script fails when none records.
// - mixed: picks among the passing stills; a still with a passing moving version is recorded, else
//   (or when the recording fails) it is a JPEG of the still; a failed render tries another still,
//   up to three times.
// --algorithm takes a still or a moving version's id (in motion mode, a still stands for its
// moving version); --still keeps to a picture of the still. The site defaults to the SITE_URL
// environment variable. Prints a JSON line on stdout:
// { "algorithm", "number", "date", "file", "kind": "image" | "video" }.

import { spawn, spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import type { Browser, Page } from "playwright"
import {
	CANVAS_WAIT_MS,
	launchBrowser,
	renderAlgorithm,
	root,
	startServer,
} from "./render.ts"

// Story #1 is the one posted on this day
const START_DATE = "2026-12-25"
const ATTEMPTS = 3
// Rendered at 540 x 960 CSS pixels with a device scale factor of 2: 1080 x 1920, 9:16
const VIEWPORT = { width: 540, height: 960 }
const SCALE = 2
const STORY = { width: 1080, height: 1920 }
// A moving version is recorded at the story's size directly: most set a pixel density of 1
const FPS = 30
const FRAMES = 8 * FPS
// Software WebGL is slow: a heavy moving version can take a few seconds a frame
const VIDEO_TIMEOUT_MS = 20 * 60_000
const MOTION_SUFFIX = "_motion"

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

const passing = (): Set<string> => {
	const results = JSON.parse(
		readFileSync(path.join(root, "scripts", "smoke-results.json"), "utf8"),
	) as Record<string, { status: string }>
	return new Set(
		Object.entries(results)
			.filter(([, record]) => record.status === "ok")
			.map(([id]) => id),
	)
}

// "spiral" → "spiral/spiral_motion", "order/order_3" → "order/order_3_motion"
const motionOf = (id: string): string => {
	const [folder, file] = id.split("/")
	return `${folder}/${file ?? folder}${MOTION_SUFFIX}`
}

const MODES = ["motion", "mixed"] as const
type Mode = (typeof MODES)[number]
const modeOption = option("--mode") ?? process.env.STORY_MODE ?? "motion"
if (!MODES.includes(modeOption as Mode)) {
	console.error(`Unknown mode "${modeOption}": motion or mixed`)
	process.exit(2)
}
const stillOnly = process.argv.includes("--still")
// --still keeps to a picture, whatever the mode
const mode: Mode = stillOnly ? "mixed" : (modeOption as Mode)
const forced = option("--algorithm")
const ok = passing()

const shuffled = <T>(items: T[]): T[] => {
	const copy = [...items]
	for (let i = copy.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1))
		;[copy[i], copy[j]] = [copy[j] as T, copy[i] as T]
	}
	return copy
}

const pickCandidates = (): string[] => {
	if (mode === "motion") {
		if (forced) {
			const motion = forced.endsWith(MOTION_SUFFIX) ? forced : motionOf(forced)
			if (!ok.has(motion)) {
				console.error(
					`${motion} did not pass its smoke test or does not exist (use --mode mixed or --still)`,
				)
				process.exit(2)
			}
			return [motion]
		}
		// Three different moving versions: a failed recording moves on to another piece
		return shuffled([...ok].filter((id) => id.endsWith(MOTION_SUFFIX))).slice(
			0,
			ATTEMPTS,
		)
	}
	if (forced) return [forced]
	// The moving versions are not drawn on their own: a still brings its moving version along
	const pool = [...ok].filter((id) => !id.endsWith(MOTION_SUFFIX))
	return Array.from(
		{ length: ATTEMPTS },
		() => pool[Math.floor(Math.random() * pool.length)] ?? "",
	)
}
const candidates = pickCandidates()

// The story of a candidate: its moving version when it has one that passed its smoke test
const plan = (id: string): { still: string; motion?: string } => {
	if (id.endsWith(MOTION_SUFFIX)) {
		const [folder, file = ""] = id.split("/")
		const stem = file.slice(0, -MOTION_SUFFIX.length)
		const still = stem === folder ? folder : `${folder}/${stem}`
		return stillOnly ? { still } : { still, motion: id }
	}
	const motion = motionOf(id)
	return !stillOnly && ok.has(motion) ? { still: id, motion } : { still: id }
}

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
	const url = `${site}?algo=${algorithm}`.replace(/^https?:\/\//, "")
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

// The story page, around a first picture; setPicture swaps the picture for a video's next frame
const openStory = async (png: Buffer, algorithm: string): Promise<Page> => {
	const page = await browser.newPage({ viewport: STORY })
	await page.setContent(storyHtml(png, algorithm), { waitUntil: "load" })
	await page.evaluate(() => document.fonts.ready)
	return page
}

const setPicture = (page: Page, png: Buffer): Promise<void> =>
	page.evaluate(
		async (src) => {
			const images = [...document.querySelectorAll("img")]
			for (const image of images) image.src = src
			await Promise.all(images.map((image) => image.decode()))
		},
		`data:image/png;base64,${png.toString("base64")}`,
	)

const storyFile = async (extension: string): Promise<string> => {
	const dir = path.join(root, "output", "_story")
	await mkdir(dir, { recursive: true })
	return path.join(dir, `${date}.${extension}`)
}

const imageStory = async (algorithm: string): Promise<string | null> => {
	const render = await renderAlgorithm(
		browser,
		baseUrl,
		algorithm,
		VIEWPORT,
		SCALE,
	)
	if (!render.ok) {
		console.error(`FAIL  ${algorithm}: ${render.reason}`)
		return null
	}
	const page = await openStory(render.png, algorithm)
	const jpeg = await page.screenshot({ type: "jpeg", quality: 90 })
	await page.close()
	const file = await storyFile("jpg")
	await writeFile(file, jpeg)
	return file
}

// Steps the moving version through its loop with its clock pinned to each frame (as the `v`
// recording does), lays each frame into the story page, and pipes the screenshots to ffmpeg
const videoStory = async (
	browser: Browser,
	algorithm: string,
): Promise<string> => {
	if (spawnSync("ffmpeg", ["-version"]).status !== 0) {
		throw new Error("ffmpeg is not installed")
	}
	const file = await storyFile("mp4")
	const ffmpeg = spawn(
		"ffmpeg",
		[
			"-y",
			"-loglevel",
			"error",
			"-f",
			"image2pipe",
			"-framerate",
			String(FPS),
			"-c:v",
			"mjpeg",
			"-i",
			"-",
			"-c:v",
			"libx264",
			"-profile:v",
			"high",
			"-pix_fmt",
			"yuv420p",
			"-crf",
			"18",
			// Caps a busy piece at about 15 MB for 8 s: Instagram takes stories up to 100 MB and
			// processes a heavy video for longer than the publisher waits
			"-maxrate",
			"15M",
			"-bufsize",
			"30M",
			"-movflags",
			"+faststart",
			file,
		],
		{ stdio: ["pipe", "inherit", "inherit"] },
	)
	const encoded = new Promise<void>((resolve, reject) => {
		ffmpeg.on("error", reject)
		ffmpeg.on("close", (code) =>
			code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}`)),
		)
	})
	encoded.catch(() => {})
	// A failure shows through `encoded`; without a listener, a closed pipe would crash the script
	ffmpeg.stdin.on("error", () => {})

	const sketch = await browser.newPage({ viewport: STORY })
	const errors: string[] = []
	sketch.on("pageerror", (error) => errors.push(error.message))
	let story: Page | null = null
	let frames = 0
	try {
		await sketch.goto(
			`${baseUrl}dev.html?algorithm=${encodeURIComponent(algorithm)}`,
		)
		await sketch.locator("canvas").first().waitFor({ timeout: CANVAS_WAIT_MS })
		await sketch.waitForFunction(
			() =>
				document.querySelector("canvas")?.dataset.done !== "false" &&
				"__stepAnimation" in window,
			undefined,
			{ timeout: CANVAS_WAIT_MS },
		)
		await sketch.waitForTimeout(2500)

		await sketch.exposeFunction(
			"__storyFrame",
			async (frameIndex: number, dataUrl: string) => {
				const png = Buffer.from(dataUrl.split(",")[1] ?? "", "base64")
				story ??= await openStory(png, algorithm)
				await setPicture(story, png)
				const jpeg = await story.screenshot({ type: "jpeg", quality: 92 })
				if (!ffmpeg.stdin.write(jpeg)) {
					await new Promise((resolve) => ffmpeg.stdin.once("drain", resolve))
				}
				frames = frameIndex + 1
				if (frames % 30 === 0) console.error(`frame ${frames}/${FRAMES}`)
			},
		)
		const recording = sketch.evaluate(async () => {
			type Step = (
				onFrame: (canvas: HTMLCanvasElement, index: number) => Promise<void>,
			) => Promise<void>
			type Send = (index: number, dataUrl: string) => Promise<void>
			const step = Reflect.get(window, "__stepAnimation") as Step
			const send = Reflect.get(window, "__storyFrame") as Send
			await step((canvas, index) => send(index, canvas.toDataURL("image/png")))
		})
		let timer: ReturnType<typeof setTimeout> | undefined
		const timeout = new Promise<never>((_, reject) => {
			timer = setTimeout(
				() => reject(new Error("recording timed out")),
				VIDEO_TIMEOUT_MS,
			)
		})
		try {
			await Promise.race([recording, timeout])
		} finally {
			clearTimeout(timer)
		}
		if (errors.length > 0) throw new Error(errors.slice(0, 3).join(" | "))
		if (frames !== FRAMES) throw new Error(`${frames} frames of ${FRAMES}`)
		ffmpeg.stdin.end()
		await encoded
		return file
	} catch (error) {
		ffmpeg.kill()
		throw error
	} finally {
		await sketch.close()
		await (story as Page | null)?.close()
	}
}

const { baseUrl, server } = await startServer()
const browser = await launchBrowser()
let output:
	| { algorithm: string; file: string; kind: "image" | "video" }
	| undefined
try {
	for (const candidate of candidates) {
		const { still, motion } = plan(candidate)
		if (motion) {
			try {
				const file = await videoStory(browser, motion)
				output = { algorithm: motion, file, kind: "video" }
				break
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error)
				if (mode === "motion") {
					console.error(`FAIL  ${motion}: ${message}`)
					continue
				}
				console.error(`FAIL  ${motion}: ${message}; falling back to the still`)
			}
		}
		const file = await imageStory(still)
		if (file) {
			output = { algorithm: still, file, kind: "image" }
			break
		}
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
