// Renders algorithms headless: a Vite server, a Chromium with software WebGL, and the wait for a
// sketch's canvas. Used by scripts/smoke.ts and scripts/story.ts.

import path from "node:path"
import { fileURLToPath } from "node:url"
import { type Browser, chromium } from "playwright"
import { createServer, type ViteDevServer } from "vite"

export const root = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"..",
)

const RENDER_WAIT_MS = Number(process.env.SMOKE_WAIT_MS ?? 2500)
// Upper bounds only: a fast sketch moves on as soon as its canvas is up or its drawing is done.
// A slow one-frame picture can block the page for several seconds before the canvas shows.
export const CANVAS_WAIT_MS = Number(process.env.SMOKE_CANVAS_WAIT_MS ?? 30000)
const MAX_PROGRESSIVE_WAIT_MS = Number(process.env.SMOKE_MAX_WAIT_MS ?? 300000)
export const MIN_FOREGROUND_RATIO = 0.005

/** A dev server on a free port, or none when SMOKE_URL points to a running one. */
export const startServer = async (): Promise<{
	baseUrl: string
	server: ViteDevServer | null
}> => {
	const url = process.env.SMOKE_URL
	if (url) return { baseUrl: url, server: null }
	const server = await createServer({
		root,
		configFile: path.join(root, "vite.config.mts"),
		server: { port: 0, strictPort: false },
		logLevel: "error",
	})
	await server.listen()
	const address = server.httpServer?.address()
	const port = typeof address === "object" && address ? address.port : 5173
	return { baseUrl: `http://localhost:${port}/`, server }
}

export const launchBrowser = (): Promise<Browser> =>
	chromium.launch({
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

export type Render =
	{ ok: true; png: Buffer } | { ok: false; reason: string; png?: Buffer }

/**
 * Opens dev.html (each algorithm's own palette) at the given window size, waits for the picture
 * and returns a screenshot of the canvas. Fails on page errors or a blank canvas.
 */
export const renderAlgorithm = async (
	browser: Browser,
	baseUrl: string,
	name: string,
	viewport: { width: number; height: number },
	deviceScaleFactor = 1,
): Promise<Render> => {
	// The canvas takes the window's size
	const page = await browser.newPage({ viewport, deviceScaleFactor })
	// Screenshots and attribute reads wait for a page busy drawing, too
	page.setDefaultTimeout(2 * CANVAS_WAIT_MS)
	const errors: string[] = []
	page.on("pageerror", (error) => errors.push(error.message))
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text())
	})
	try {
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
		const relevant = errors.filter((text) => !text.includes("favicon"))
		if (relevant.length > 0) {
			return { ok: false, reason: relevant.slice(0, 3).join(" | "), png }
		}
		const ratio = (await page.evaluate(foregroundRatio(png))) as number
		if (ratio < MIN_FOREGROUND_RATIO) {
			return { ok: false, reason: "blank canvas", png }
		}
		return { ok: true, png }
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error)
		const detail =
			errors.length > 0 ? ` (${errors.slice(0, 3).join(" | ")})` : ""
		return { ok: false, reason: `${message.split("\n")[0]}${detail}` }
	} finally {
		await page.close()
	}
}
