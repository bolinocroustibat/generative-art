// Checks moving versions (<stem>_motion.ts) against their stills.
//
//   bun scripts/motion-check.ts [--seed <n>] [--fps] <id> [<id> ...]
//
// For each id: renders the still and the moving version with performance.now driven by the
// script, captures the moving version at 0, 4 and 8 s, and prints the share of pixels that differ:
// still~t0 near 0 % (a few % from antialiasing), t0~t4 clearly above 0 (it moves), t0~t8 exactly
// 0 % (it loops over the 8-second MP4). The frames go to output/_motion/ to look at.
// With --fps, also measures the page frame rate at 1500 x 960 in a Chromium with the GPU (the
// software WebGL of the frame captures is too slow to judge speed); 30 is the cap.

import { mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import { type Browser, chromium, type Page } from "playwright"
import { CANVAS_WAIT_MS, launchBrowser, root, startServer } from "./render.ts"

const args = process.argv.slice(2)
const flag = (name: string): boolean => {
	const i = args.indexOf(name)
	if (i >= 0) args.splice(i, 1)
	return i >= 0
}
const option = (name: string): string | undefined => {
	const i = args.indexOf(name)
	if (i < 0) return undefined
	const [, value] = args.splice(i, 2)
	return value
}
const measureFps = flag("--fps")
const seed = Number(option("--seed") ?? 12345)
const ids = args
if (ids.length === 0 || ids.some((id) => !id.endsWith("_motion"))) {
	console.error(
		"Usage: bun scripts/motion-check.ts [--seed <n>] [--fps] <folder>/<stem>_motion ...",
	)
	process.exit(1)
}

const outDir = path.join(root, "output", "_motion")
mkdirSync(outDir, { recursive: true })

// The still of a moving version: spiral/spiral_motion -> spiral, order/order_3_motion -> order/order_3
const stillOf = (id: string): string => {
	const [folder, file = ""] = id.split("/")
	const stem = file.replace(/_motion$/, "")
	return stem === folder ? folder : `${folder}/${stem}`
}

const SETTLE_MS = 3000
const TIMES = [4000, 8000]

// Share of pixels whose difference, as gray (0.299 R + 0.587 G + 0.114 B), is above 40
const diffShare = (page: Page, a: Buffer, b: Buffer): Promise<number> =>
	page.evaluate(
		async ([a64, b64]) => {
			const load = async (b: string) => {
				const blob = await (await fetch(`data:image/png;base64,${b}`)).blob()
				const bitmap = await createImageBitmap(blob)
				const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
				const context = canvas.getContext(
					"2d",
				) as OffscreenCanvasRenderingContext2D
				context.drawImage(bitmap, 0, 0)
				return context.getImageData(0, 0, bitmap.width, bitmap.height).data
			}
			const [x, y] = await Promise.all([load(a64), load(b64)])
			if (x.length !== y.length) return 1
			let count = 0
			for (let i = 0; i < x.length; i += 4) {
				const gray =
					0.299 * Math.abs(x[i] - y[i]) +
					0.587 * Math.abs(x[i + 1] - y[i + 1]) +
					0.114 * Math.abs(x[i + 2] - y[i + 2])
				if (gray > 40) count++
			}
			return count / (x.length / 4)
		},
		[a.toString("base64"), b.toString("base64")] as const,
	)

const open = async (
	browser: Browser,
	baseUrl: string,
	algorithm: string,
	viewport: { width: number; height: number },
	driveTime: boolean,
): Promise<{ page: Page; errors: string[] }> => {
	const page = await browser.newPage({ viewport })
	if (driveTime) {
		await page.addInitScript(() => {
			const w = window as unknown as { __time: number }
			w.__time = 0
			performance.now = () => w.__time
		})
	}
	const errors: string[] = []
	page.on("pageerror", (e) => errors.push(e.message))
	await page.goto(
		`${baseUrl}dev.html?algorithm=${encodeURIComponent(algorithm)}&seed=${seed}`,
	)
	await page.locator("canvas").first().waitFor({ timeout: CANVAS_WAIT_MS })
	await page.waitForTimeout(SETTLE_MS)
	// A still that draws over several frames sets canvas.dataset.done to "true" when finished
	await page.waitForFunction(
		() => document.querySelector("canvas")?.dataset.done !== "false",
		undefined,
		{ timeout: CANVAS_WAIT_MS },
	)
	return { page, errors }
}

const setTime = (page: Page, ms: number) =>
	page.evaluate((v) => {
		;(window as unknown as { __time: number }).__time = v
	}, ms)

const { baseUrl, server } = await startServer()
const browser = await launchBrowser()
const gpu = measureFps
	? await chromium.launch({
			args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=metal"],
		})
	: null
let failed = false

for (const id of ids) {
	const name = id.replace("/", "__")
	const shot = (page: Page) => page.locator("canvas").first().screenshot()

	const still = await open(
		browser,
		baseUrl,
		stillOf(id),
		{ width: 960, height: 600 },
		true,
	)
	const stillPng = await shot(still.page)

	const motion = await open(
		browser,
		baseUrl,
		id,
		{ width: 960, height: 600 },
		true,
	)
	const frames: Buffer[] = [await shot(motion.page)]
	for (const t of TIMES) {
		await setTime(motion.page, t)
		await motion.page.waitForTimeout(1500)
		frames.push(await shot(motion.page))
	}
	const [t0, t4, t8] = frames as [Buffer, Buffer, Buffer]
	writeFileSync(path.join(outDir, `${name}_still.png`), stillPng)
	writeFileSync(path.join(outDir, `${name}_t0.png`), t0)
	writeFileSync(path.join(outDir, `${name}_t4.png`), t4)
	writeFileSync(path.join(outDir, `${name}_t8.png`), t8)

	const pct = (v: number) => `${(v * 100).toFixed(1)} %`.padStart(7)
	const stillT0 = await diffShare(motion.page, stillPng, t0)
	const t0t4 = await diffShare(motion.page, t0, t4)
	const t0t8 = await diffShare(motion.page, t0, t8)
	const errors = [...still.errors, ...motion.errors]
	await still.page.close()
	await motion.page.close()

	let fps = ""
	if (gpu) {
		const page = await gpu.newPage({ viewport: { width: 1500, height: 960 } })
		await page.goto(
			`${baseUrl}dev.html?algorithm=${encodeURIComponent(id)}&seed=${seed}`,
		)
		await page.locator("canvas").first().waitFor({ timeout: CANVAS_WAIT_MS })
		await page.waitForTimeout(SETTLE_MS)
		const rate = await page.evaluate(
			() =>
				new Promise<number>((resolve) => {
					let n = 0
					const start = performance.now()
					const step = () => {
						n++
						if (performance.now() - start < 3000) requestAnimationFrame(step)
						else resolve(n / 3)
					}
					requestAnimationFrame(step)
				}),
		)
		fps = `   fps ${rate.toFixed(1)}`
		await page.close()
	}

	const bad = errors.length > 0 || t0t8 > 0 || t0t4 === 0
	failed ||= bad
	console.log(
		`${bad ? "FAIL" : "ok  "}  ${id.padEnd(40)} still~t0 ${pct(stillT0)}   t0~t4 ${pct(t0t4)}   t0~t8 ${pct(t0t8)}${fps}`,
	)
	if (errors.length) console.log(`      errors: ${errors.join(" | ")}`)
}

await gpu?.close()
await browser.close()
await server?.close()
process.exit(failed ? 1 : 0)
