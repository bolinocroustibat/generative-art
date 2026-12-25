// Renders each algorithm in a headless browser and fails on errors or a blank canvas.
// Usage: bun scripts/smoke.ts <algorithm> [<algorithm> ...]
//        bun scripts/smoke.ts --changed   (only algorithms new or changed since their last test)
// Each result goes to scripts/smoke-results.json with the date and a fingerprint of the
// algorithm's files (its folder and data/palettes/<folder>.ts) at test time.
// Thumbnails go to output/_smoke/<algorithm>.png.
// Set SMOKE_URL to reuse a running dev server instead of starting one.
// A sketch that draws over several frames sets canvas.dataset.done = "false" while drawing
// and "true" when finished; the check then waits up to SMOKE_MAX_WAIT_MS (5 min) for it.
// SMOKE_CANVAS_WAIT_MS (30 s) bounds the wait for the canvas itself.

import { execSync } from "node:child_process"
import { createHash } from "node:crypto"
import {
	existsSync,
	readdirSync,
	readFileSync,
	statSync,
	writeFileSync,
} from "node:fs"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"
import { createServer } from "vite"

const RENDER_WAIT_MS = Number(process.env.SMOKE_WAIT_MS ?? 2500)
// Upper bounds only: a fast sketch moves on as soon as its canvas is up or its drawing is done.
// A slow one-frame picture can block the page for several seconds before the canvas shows.
const CANVAS_WAIT_MS = Number(process.env.SMOKE_CANVAS_WAIT_MS ?? 30000)
const MAX_PROGRESSIVE_WAIT_MS = Number(process.env.SMOKE_MAX_WAIT_MS ?? 300000)
const MIN_FOREGROUND_RATIO = 0.005

type Result = { name: string; ok: boolean; reason?: string }

type SmokeRecord = {
	status: "ok" | "fail"
	reason?: string
	note?: string // set by hand, e.g. why a "blank canvas" is a sparse picture
	fingerprint: string
	testedAt: string
	commit: string
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const outputDir = path.join(root, "output", "_smoke")
const resultsPath = path.join(root, "scripts", "smoke-results.json")
await mkdir(outputDir, { recursive: true })

// Thumbnails and results must come from each algorithm's own palette
const settings = readFileSync(path.join(root, "settings.ts"), "utf8")
if (/^export const COLOR_PALETTE/m.test(settings)) {
	console.error(
		"COLOR_PALETTE is set in settings.ts: comment it out before running the smoke check",
	)
	process.exit(2)
}

// Every runnable algorithm: an index.ts or variant file ending with new p5(sketch)
const discoverIds = (): string[] => {
	const ids: string[] = []
	const algorithms = path.join(root, "algorithms")
	for (const folder of readdirSync(algorithms).sort()) {
		const dir = path.join(algorithms, folder)
		for (const file of readdirSync(dir).filter((f) => f.endsWith(".ts"))) {
			const code = readFileSync(path.join(dir, file), "utf8")
			if (!/new p5\(sketch\)\s*$/.test(code)) continue
			ids.push(file === "index.ts" ? folder : `${folder}/${file.slice(0, -3)}`)
		}
	}
	return ids
}

// Hash of the algorithm's folder (all its files) and its palette file.
// Shared helpers are not included: after changing one, test the algorithms that import it.
const fingerprint = (id: string): string => {
	const folder = id.split("/")[0] ?? id
	const dir = path.join(root, "algorithms", folder)
	const files = (readdirSync(dir, { recursive: true }) as string[])
		.sort()
		.map((f) => path.join(dir, f))
		.filter((f) => statSync(f).isFile())
	const palette = path.join(root, "data", "palettes", `${folder}.ts`)
	if (existsSync(palette)) files.push(palette)
	const hash = createHash("sha256")
	for (const file of files) {
		hash.update(path.relative(root, file))
		hash.update(readFileSync(file))
	}
	return hash.digest("hex").slice(0, 12)
}

const loadResults = (): Partial<Record<string, SmokeRecord>> => {
	if (!existsSync(resultsPath)) return {}
	return JSON.parse(readFileSync(resultsPath, "utf8"))
}

const commit = (() => {
	try {
		const head = execSync("git rev-parse --short HEAD", { cwd: root })
			.toString()
			.trim()
		const dirty = execSync(
			"git status --porcelain -- algorithms data/palettes",
			{
				cwd: root,
			},
		)
			.toString()
			.trim()
		return dirty ? `${head}+uncommitted` : head
	} catch {
		return "unknown"
	}
})()

// Read, merge and write back right away, so parallel runs and aborted runs keep their results
const saveResult = (id: string, ok: boolean, reason?: string): void => {
	const results = loadResults()
	const previous = results[id]
	const print = fingerprint(id)
	results[id] = {
		status: ok ? "ok" : "fail",
		...(reason ? { reason } : {}),
		...(previous?.note && previous.fingerprint === print
			? { note: previous.note }
			: {}),
		fingerprint: print,
		testedAt: new Date().toISOString(),
		commit,
	}
	const sorted = Object.fromEntries(
		Object.entries(results).sort(([a], [b]) => a.localeCompare(b)),
	)
	writeFileSync(resultsPath, `${JSON.stringify(sorted, null, "\t")}\n`)
}

const args = process.argv.slice(2)
let names = args.filter((arg) => !arg.startsWith("--"))
if (args.includes("--changed")) {
	const results = loadResults()
	names = discoverIds().filter(
		(id) => results[id]?.fingerprint !== fingerprint(id),
	)
	console.log(`${names.length} algorithms new or changed since their last test`)
	if (names.length === 0) process.exit(0)
}
if (names.length === 0) {
	console.error(
		"Usage: bun scripts/smoke.ts <algorithm> [<algorithm> ...] | --changed",
	)
	process.exit(2)
}

let baseUrl = process.env.SMOKE_URL
const server = baseUrl
	? null
	: await createServer({
			root,
			configFile: path.join(root, "vite.config.mts"),
			server: { port: 0, strictPort: false },
			logLevel: "error",
		})
if (server) {
	await server.listen()
	const address = server.httpServer?.address()
	const port = typeof address === "object" && address ? address.port : 5173
	baseUrl = `http://localhost:${port}/`
}

const browser = await chromium.launch({
	args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
})

// Share of pixels that differ from the most common color.
const foregroundRatio = (png: Buffer) =>
	`(async () => {
		const blob = await (await fetch("data:image/png;base64,${png.toString("base64")}")).blob()
		const bitmap = await createImageBitmap(blob)
		const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
		const context = canvas.getContext("2d")
		context.drawImage(bitmap, 0, 0)
		const data = context.getImageData(0, 0, bitmap.width, bitmap.height).data
		const counts = new Map()
		for (let i = 0; i < data.length; i += 4) {
			const key = (data[i] >> 3) * 1024 + (data[i + 1] >> 3) * 32 + (data[i + 2] >> 3)
			counts.set(key, (counts.get(key) ?? 0) + 1)
		}
		const top = Math.max(...counts.values())
		return 1 - top / (data.length / 4)
	})()`

const check = async (name: string): Promise<Result> => {
	const page = await browser.newPage({
		// The canvas takes the window's size: 1500 x 960, the size of the thumbnails
		viewport: { width: 1500, height: 960 },
	})
	// Screenshots and attribute reads wait for a page busy drawing, too
	page.setDefaultTimeout(2 * CANVAS_WAIT_MS)
	const errors: string[] = []
	page.on("pageerror", (error) => errors.push(error.message))
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text())
	})
	try {
		// dev.html: the page settings.ts drives, with each algorithm's own palette
		await page.goto(`${baseUrl}dev.html?algorithm=${encodeURIComponent(name)}`)
		const canvas = page.locator("canvas").first()
		await canvas.waitFor({ timeout: CANVAS_WAIT_MS })
		await page.waitForTimeout(RENDER_WAIT_MS)
		// Sketches that draw over several frames set canvas.dataset.done to "false", then "true".
		if ((await canvas.getAttribute("data-done")) === "false") {
			await page.waitForFunction(
				() => document.querySelector("canvas")?.dataset.done !== "false",
				undefined,
				{ timeout: MAX_PROGRESSIVE_WAIT_MS },
			)
		}
		const png = await canvas.screenshot()
		await writeFile(
			path.join(outputDir, `${name.replaceAll("/", "__")}.png`),
			png,
		)
		const relevant = errors.filter((text) => !text.includes("favicon"))
		if (relevant.length > 0) {
			return { name, ok: false, reason: relevant.slice(0, 3).join(" | ") }
		}
		const ratio = (await page.evaluate(foregroundRatio(png))) as number
		if (ratio < MIN_FOREGROUND_RATIO) {
			return { name, ok: false, reason: "blank canvas" }
		}
		return { name, ok: true }
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		const detail =
			errors.length > 0 ? ` (${errors.slice(0, 3).join(" | ")})` : ""
		return { name, ok: false, reason: `${message.split("\n")[0]}${detail}` }
	} finally {
		await page.close()
	}
}

const results: Result[] = []
for (const name of names) {
	const result = await check(name)
	results.push(result)
	saveResult(name, result.ok, result.reason)
	console.log(
		result.ok ? `ok    ${name}` : `FAIL  ${name}: ${result.reason ?? ""}`,
	)
}

await browser.close()
await server?.close()

process.exit(results.every((result) => result.ok) ? 0 : 1)
