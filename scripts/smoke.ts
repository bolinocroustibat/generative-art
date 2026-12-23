// Renders each algorithm in a headless browser and fails on errors or a blank canvas.
// Usage: bun scripts/smoke.ts <algorithm> [<algorithm> ...]
// Thumbnails go to output/_smoke/<algorithm>.png.
// Set SMOKE_URL to reuse a running dev server instead of starting one.
// A sketch that draws over several frames sets canvas.dataset.done = "false" while drawing
// and "true" when finished; the check then waits up to SMOKE_MAX_WAIT_MS for it.

import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright"
import { createServer } from "vite"

const RENDER_WAIT_MS = Number(process.env.SMOKE_WAIT_MS ?? 2500)
const MAX_PROGRESSIVE_WAIT_MS = Number(process.env.SMOKE_MAX_WAIT_MS ?? 180000)
const MIN_FOREGROUND_RATIO = 0.005

type Result = { name: string; ok: boolean; reason?: string }

const names = process.argv.slice(2)
if (names.length === 0) {
	console.error("Usage: bun scripts/smoke.ts <algorithm> [<algorithm> ...]")
	process.exit(2)
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const outputDir = path.join(root, "output", "_smoke")
await mkdir(outputDir, { recursive: true })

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
		viewport: { width: 1600, height: 1100 },
	})
	const errors: string[] = []
	page.on("pageerror", (error) => errors.push(error.message))
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text())
	})
	try {
		await page.goto(`${baseUrl}?algorithm=${encodeURIComponent(name)}`)
		const canvas = page.locator("canvas").first()
		await canvas.waitFor({ timeout: 10000 })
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
	console.log(
		result.ok ? `ok    ${name}` : `FAIL  ${name}: ${result.reason ?? ""}`,
	)
}

await browser.close()
await server?.close()

process.exit(results.every((result) => result.ok) ? 0 : 1)
