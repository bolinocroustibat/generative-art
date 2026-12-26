// Fails when an algorithm breaks the naming rules that pages and records rely on:
// - folder names and entry file stems are snake_case: lowercase letters and digits, words
//   joined by single underscores
// - a moving version is <stem>_motion.ts, and its still (<stem>.ts, or index.ts when <stem> is
//   the folder) exists, so the explorer can pair them; no folder holds an animation on its own
//   (*_ani, *animados, *_animation, *video)
// - setupKeyboardControls gets the algorithm's id as algorithmName
// - every `ported` or `reworked` target of scripts/port-manifest.json is an existing id, so a
//   rename that forgets the manifest fails
// - an original piece (a folder that is no ported target's folder) does not take the name of a
//   skipped sketch or the former name of a reworked one
// Prints the share of original pieces among the stills.
// Usage: bun scripts/check-names.ts (part of bun run check)

import { existsSync, readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

type ManifestEntry = {
	source: string
	target: string
	status: "ported" | "skipped" | "reworked"
	formerTarget?: string
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const algorithms = path.join(root, "algorithms")
const MOTION_SUFFIX = "_motion"
const SNAKE_CASE = /^[a-z0-9]+(_[a-z0-9]+)*$/
const ANIMATION_FOLDER = /(_ani|animados|_animation|video)$/
const problems: string[] = []
const ids = new Set<string>()

for (const folder of readdirSync(algorithms, { withFileTypes: true })) {
	if (!folder.isDirectory()) continue
	if (!SNAKE_CASE.test(folder.name)) {
		problems.push(`${folder.name}: a folder name is snake_case`)
	}
	if (ANIMATION_FOLDER.test(folder.name)) {
		problems.push(
			`${folder.name}: an animation is <stem>${MOTION_SUFFIX}.ts or a variant in its still's folder`,
		)
	}
	const folderPath = path.join(algorithms, folder.name)
	for (const file of readdirSync(folderPath)) {
		if (!file.endsWith(".ts")) continue
		const text = readFileSync(path.join(folderPath, file), "utf8")
		if (!text.includes("new p5(sketch)")) continue
		const stem = path.basename(file, ".ts")
		const id = stem === "index" ? folder.name : `${folder.name}/${stem}`
		ids.add(id)

		if (!SNAKE_CASE.test(stem)) {
			problems.push(`${id}: a file name is snake_case`)
		}
		if (stem.endsWith(MOTION_SUFFIX)) {
			const still = stem.slice(0, -MOTION_SUFFIX.length)
			const stillFile = still === folder.name ? "index.ts" : `${still}.ts`
			if (!existsSync(path.join(folderPath, stillFile))) {
				problems.push(
					`${id}: no still to pair with (${folder.name}/${stillFile})`,
				)
			}
		}

		const name = text.match(/algorithmName:\s*["']([^"']+)["']/)?.[1]
		if (name !== undefined && name !== id) {
			problems.push(`${id}: algorithmName is "${name}"`)
		}
	}
}

const manifest = JSON.parse(
	readFileSync(path.join(root, "scripts", "port-manifest.json"), "utf8"),
) as { entries: ManifestEntry[] }
const folderOf = (id: string): string => id.split("/")[0] ?? id
const portFolders = new Set<string>()
const takenNames = new Set<string>()
for (const entry of manifest.entries) {
	if (entry.status === "ported" || entry.status === "reworked") {
		if (!ids.has(entry.target)) {
			problems.push(
				`port-manifest: ${entry.source} points to "${entry.target}", which is not an algorithm`,
			)
		}
	}
	if (entry.status === "ported") portFolders.add(folderOf(entry.target))
	if (entry.status === "skipped") takenNames.add(folderOf(entry.target))
	if (entry.formerTarget) takenNames.add(folderOf(entry.formerTarget))
}

const stills = [...ids].filter((id) => !id.endsWith(MOTION_SUFFIX))
const originals = stills.filter((id) => !portFolders.has(folderOf(id)))
for (const folder of new Set(originals.map(folderOf))) {
	if (takenNames.has(folder)) {
		problems.push(
			`${folder}: an original piece reuses the name of a skipped or reworked sketch`,
		)
	}
}

if (problems.length > 0) {
	console.error(problems.join("\n"))
	process.exit(1)
}

const share = ((100 * originals.length) / stills.length).toFixed(1)
console.log(`originals: ${originals.length} / ${stills.length} (${share}%)`)
