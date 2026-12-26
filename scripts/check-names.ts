// Fails when a sketch file breaks the naming rules that pages rely on:
// - a moving version is <stem>_motion.ts, and its still (<stem>.ts, or index.ts when <stem> is
//   the folder) exists, so the explorer can pair them
// - setupKeyboardControls gets the algorithm's id as algorithmName
// Usage: bun scripts/check-names.ts (part of bun run check)

import { existsSync, readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const algorithms = path.join(root, "algorithms")
const MOTION_SUFFIX = "_motion"
const problems: string[] = []

for (const folder of readdirSync(algorithms, { withFileTypes: true })) {
	if (!folder.isDirectory()) continue
	const folderPath = path.join(algorithms, folder.name)
	for (const file of readdirSync(folderPath)) {
		if (!file.endsWith(".ts")) continue
		const text = readFileSync(path.join(folderPath, file), "utf8")
		if (!text.includes("new p5(sketch)")) continue
		const stem = path.basename(file, ".ts")
		const id = stem === "index" ? folder.name : `${folder.name}/${stem}`

		if (/Motion$/.test(stem)) {
			problems.push(
				`${id}: a moving version is named <stem>${MOTION_SUFFIX}.ts`,
			)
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

if (problems.length > 0) {
	console.error(problems.join("\n"))
	process.exit(1)
}
