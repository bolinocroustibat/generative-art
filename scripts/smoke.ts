// Renders each algorithm in a headless browser and fails on errors or a blank canvas.
// Usage: bun scripts/smoke.ts <algorithm> [<algorithm> ...]
//        bun scripts/smoke.ts --changed   (only algorithms new or changed since their last test)
// Each result goes to scripts/smoke-results.json with the date and a fingerprint of the
// algorithm's files (its folder and data/palettes/algorithms/<folder>.ts) at test time.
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
import { algorithmId, folderOf } from "../helpers/algorithmId.ts"
import { launchBrowser, renderAlgorithm, root, startServer } from "./render.ts"

type Result = { name: string; ok: boolean; reason?: string }

type SmokeRecord = {
	status: "ok" | "fail"
	reason?: string
	note?: string // set by hand, e.g. why a "blank canvas" is a sparse picture
	fingerprint: string
	testedAt: string
	commit: string
}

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
			ids.push(algorithmId(folder, file.slice(0, -3)))
		}
	}
	return ids
}

// Hash of the algorithm's folder (all its files) and its palette file.
// Shared helpers are not included: after changing one, test the algorithms that import it.
const fingerprint = (id: string): string => {
	const folder = folderOf(id)
	const dir = path.join(root, "algorithms", folder)
	const files = (readdirSync(dir, { recursive: true }) as string[])
		.sort()
		.map((f) => path.join(dir, f))
		.filter((f) => statSync(f).isFile())
	const palette = path.join(
		root,
		"data",
		"palettes",
		"algorithms",
		`${folder}.ts`,
	)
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
			"git status --porcelain -- algorithms data/palettes/algorithms",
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

const { baseUrl, server } = await startServer()
const browser = await launchBrowser()

const check = async (name: string): Promise<Result> => {
	// 1500 x 960: the size of the thumbnails
	const render = await renderAlgorithm(browser, baseUrl, name, {
		width: 1500,
		height: 960,
	})
	if (render.png) {
		await writeFile(
			path.join(outputDir, `${name.replaceAll("/", "__")}.png`),
			render.png,
		)
	}
	return render.ok
		? { name, ok: true }
		: { name, ok: false, reason: render.reason }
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
