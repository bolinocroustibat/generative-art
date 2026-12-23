// Lists every Processing sketch in the Generativos folders and where its port goes.
// Usage: bun scripts/build-manifest.ts
// Keeps the status of entries already in scripts/port-manifest.json.

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

type Status = "todo" | "ported" | "skipped" | "failed"

type Entry = {
	source: string
	year: string
	piece: string
	target: string
	tags: string[]
	status: Status
	reason?: string
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const manifestPath = path.join(root, "scripts", "port-manifest.json")

// Folders whose subfolders are pieces of their own, not variants of one piece.
const GROUPING_FOLDERS = new Set(["2020/generative"])

const SOURCES = [
	"2018/Generativos",
	"2019/generativos",
	"2017/Generativos",
	"2014/Generativos",
	"2015/Generativos",
	"2016/Generativos",
	"2020/generative",
]

const LIBRARIES: Record<string, RegExp> = {
	peasy: /import peasy|PeasyCam/,
	toxi: /import toxi/,
	megamu: /import megamu/,
	geomerative: /import geomerative/,
	controlP5: /import controlP5/,
	sound: /import (processing\.sound|ddf\.minim)/,
	video: /import processing\.video|Capture\b/,
	kinect: /Kinect|import (SimpleOpenNI|KinectPV2|org\.openkinect)/,
	pdf: /import processing\.pdf/,
	svg: /import processing\.svg|loadShape\(/,
}

const UNPORTABLE = ["sound", "video", "kinect"]

const sanitize = (name: string): string =>
	name
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/[^A-Za-z0-9_]+/g, "_")
		.replace(/^_+|_+$/g, "")

const sketchDirs = (dir: string): string[] => {
	const entries = readdirSync(dir, { withFileTypes: true })
	const found = entries.some((e) => e.isFile() && e.name.endsWith(".pde"))
		? [dir]
		: []
	for (const entry of entries) {
		if (entry.isDirectory() && !entry.name.startsWith(".")) {
			found.push(...sketchDirs(path.join(dir, entry.name)))
		}
	}
	return found
}

const readSketch = (dir: string): string =>
	readdirSync(dir)
		.filter((name) => name.endsWith(".pde"))
		.map((name) => readFileSync(path.join(dir, name), "utf8"))
		.join("\n")

const tagsFor = (dir: string, code: string): string[] => {
	const tags: string[] = []
	if (/\bP3D\b|\bOPENGL\b/.test(code)) tags.push("P3D")
	for (const match of code.matchAll(/loadShader\(\s*"([^"]+)"/g)) {
		tags.push(`shader:${match[1]}`)
	}
	for (const match of code.matchAll(/loadImage\(\s*"([^"]+)"/g)) {
		const file = match[1]
		const local =
			existsSync(path.join(dir, file)) ||
			existsSync(path.join(dir, "data", file))
		tags.push(local ? `image:${file}` : `missing-image:${file}`)
	}
	if (/createFont|loadFont/.test(code)) tags.push("font")
	if (/loadTable|loadStrings|loadJSON/.test(code)) tags.push("data-file")
	for (const [name, pattern] of Object.entries(LIBRARIES)) {
		if (pattern.test(code)) tags.push(`lib:${name}`)
	}
	return [...new Set(tags)]
}

const previous = new Map<string, Entry>()
if (existsSync(manifestPath)) {
	for (const entry of JSON.parse(
		readFileSync(manifestPath, "utf8"),
	) as Entry[]) {
		previous.set(entry.source, entry)
	}
}

const existing = new Set(
	readdirSync(path.join(root, "algorithms")).map((name) => name.toLowerCase()),
)
const claimed = new Map<string, string>()
const entries: Entry[] = []

for (const source of SOURCES) {
	const year = source.split("/")[0]
	const base = path.join(root, "processing", source)
	const groups = new Map<string, string[]>()
	for (const dir of sketchDirs(base)) {
		const parts = path.relative(base, dir).split(path.sep)
		const piece = GROUPING_FOLDERS.has(source) ? parts.at(-1) : parts[0]
		if (!piece) continue
		groups.set(piece, [...(groups.get(piece) ?? []), dir])
	}

	for (const [piece, dirs] of [...groups].sort(([a], [b]) =>
		a.localeCompare(b),
	)) {
		let folder = sanitize(piece).toLowerCase()
		const alreadyPorted = existing.has(folder) && !claimed.has(folder)
		if (claimed.has(folder) || (existing.has(folder) && !alreadyPorted)) {
			folder = `${folder}${year}`
		}
		claimed.set(folder, source)

		dirs.sort()
		const main =
			dirs.find(
				(dir) => path.basename(dir).toLowerCase() === piece.toLowerCase(),
			) ?? dirs.at(-1)
		for (const dir of dirs) {
			const relative = path.relative(root, dir)
			const code = readSketch(dir)
			const tags = tagsFor(dir, code)
			const target =
				dir === main ? folder : `${folder}/${sanitize(path.basename(dir))}`
			const unportable = tags.filter((tag) =>
				UNPORTABLE.includes(tag.replace("lib:", "")),
			)
			let status: Status = "todo"
			let reason: string | undefined
			if (alreadyPorted) {
				status = "ported"
				reason = `algorithms/${folder} existed before the bulk port`
			} else if (unportable.length > 0) {
				status = "skipped"
				reason = `needs ${unportable.join(", ")}`
			} else if (!/void\s+(setup|draw)\s*\(/.test(code)) {
				status = "skipped"
				reason = "no setup or draw (library or helper code)"
			}
			const kept = previous.get(relative)
			entries.push({
				source: relative,
				year,
				piece,
				target: kept?.target ?? target,
				tags,
				status: kept && kept.status !== "todo" ? kept.status : status,
				...(kept?.reason || reason ? { reason: kept?.reason ?? reason } : {}),
			})
		}
	}
}

writeFileSync(manifestPath, `${JSON.stringify(entries, null, "\t")}\n`)

const counts = new Map<string, number>()
for (const entry of entries) {
	const key = `${entry.year} ${entry.status}`
	counts.set(key, (counts.get(key) ?? 0) + 1)
}
console.log(`${entries.length} sketches`)
for (const [key, count] of [...counts].sort()) console.log(`${key}: ${count}`)
