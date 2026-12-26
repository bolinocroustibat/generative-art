import { execFileSync } from "node:child_process"
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import type { IncomingMessage, ServerResponse } from "node:http"
import path from "node:path"
import type { Plugin } from "vite"
import { defineConfig } from "vite"

// The deployed tag (APP_VERSION, set by the CI), else `git describe`, else "dev"
const appVersion = (): string => {
	if (process.env.APP_VERSION) return process.env.APP_VERSION
	try {
		return execFileSync("git", ["describe", "--tags", "--always", "--dirty"], {
			cwd: import.meta.dirname,
			encoding: "utf8",
			stdio: ["ignore", "pipe", "ignore"],
		}).trim()
	} catch {
		return "dev"
	}
}

const ALGORITHMS_MODULE = "virtual:algorithms"
const RESOLVED_ALGORITHMS_MODULE = `\0${ALGORITHMS_MODULE}`

// Helpers that every sketch imports for other reasons: they don't make a sketch use a palette
const GENERIC_HELPERS = new Set(["colorUtils", "index"])

// An import of a single helper file: from "../../helpers/tratra.ts"
const HELPER_IMPORT =
	/from\s+["'](?:\.\.\/)+helpers\/([A-Za-z0-9_]+)(?:\.ts)?["']/g

// An import of a file in the same folder: from "./wordField.ts"
const LOCAL_IMPORT = /from\s+["']\.\/([A-Za-z0-9_]+)(?:\.ts)?["']/g

type AlgorithmEntry = {
	id: string
	usesPalette: boolean
	animated: boolean
	counterpart?: string
}

// "spiral/spiral_motion" → "spiral", "order/order3_motion" → "order/order3": a variant file
// <stem>_motion.ts is the moving version of <stem>, the folder's index.ts when <stem> is the folder
const MOTION_SUFFIX = "_motion"

const stillIdFor = (motionId: string): string => {
	const [folder, file = ""] = motionId.split("/")
	const stem = file.slice(0, -MOTION_SUFFIX.length)
	return stem === folder ? folder : `${folder}/${stem}`
}

const isMotionId = (id: string): boolean => {
	const file = id.split("/")[1]
	return (
		file !== undefined &&
		file.length > MOTION_SUFFIX.length &&
		file.endsWith(MOTION_SUFFIX)
	)
}

// Links each still and its moving version both ways
const pairMotion = (entries: AlgorithmEntry[]): void => {
	const byId = new Map(entries.map((entry) => [entry.id, entry]))
	for (const motion of entries) {
		if (!motion.animated) continue
		const still = byId.get(stillIdFor(motion.id))
		if (!still || still.animated) continue
		motion.counterpart = still.id
		still.counterpart = motion.id
	}
}

// Helpers that call getColorPalette themselves (tratra, tela...)
const paletteHelpers = async (root: string): Promise<Set<string>> => {
	const folder = path.join(root, "helpers")
	const names = new Set<string>()
	for (const file of await readdir(folder)) {
		const name = path.basename(file, ".ts")
		if (!file.endsWith(".ts") || GENERIC_HELPERS.has(name)) continue
		const text = await readFile(path.join(folder, file), "utf8")
		if (text.includes("getColorPalette")) names.add(name)
	}
	return names
}

// Whether a file calls getColorPalette, imports a helper that does, or imports a file of its
// own folder that does (wordField.ts in nu_word)
const usesPalette = async (
	file: string,
	helpers: Set<string>,
	seen: Set<string> = new Set(),
): Promise<boolean> => {
	if (seen.has(file)) return false
	seen.add(file)
	const text = await readFile(file, "utf8")
	if (text.includes("getColorPalette")) return true
	for (const match of text.matchAll(HELPER_IMPORT)) {
		if (match[1] !== undefined && helpers.has(match[1])) return true
	}
	for (const match of text.matchAll(LOCAL_IMPORT)) {
		if (match[1] === undefined) continue
		const local = path.join(path.dirname(file), `${match[1]}.ts`)
		try {
			if (await usesPalette(local, helpers, seen)) return true
		} catch {
			// Not a TypeScript file of the folder
		}
	}
	return false
}

// Every file that starts a sketch, as in tools/gallery/main.py, and whether it uses a palette
const listAlgorithms = async (root: string): Promise<AlgorithmEntry[]> => {
	const helpers = await paletteHelpers(root)
	const algorithmsFolder = path.join(root, "algorithms")
	const entries: AlgorithmEntry[] = []
	for (const folder of await readdir(algorithmsFolder, {
		withFileTypes: true,
	})) {
		if (!folder.isDirectory()) continue
		const folderPath = path.join(algorithmsFolder, folder.name)
		for (const file of await readdir(folderPath)) {
			if (!file.endsWith(".ts")) continue
			const text = await readFile(path.join(folderPath, file), "utf8")
			if (!text.includes("new p5(sketch)")) continue
			const stem = path.basename(file, ".ts")
			entries.push({
				id: stem === "index" ? folder.name : `${folder.name}/${stem}`,
				usesPalette: await usesPalette(path.join(folderPath, file), helpers),
				animated: false,
			})
		}
	}
	for (const entry of entries) entry.animated = isMotionId(entry.id)
	pairMotion(entries)
	return entries.sort((a, b) =>
		a.id.toLowerCase().localeCompare(b.id.toLowerCase()),
	)
}

// virtual:algorithms, the list the explorer draws from. Rebuilt when a sketch or helper changes.
const algorithmsPlugin = (): Plugin => {
	let root = process.cwd()
	return {
		name: "algorithms-list",
		configResolved(config) {
			root = config.root
		},
		resolveId(id) {
			return id === ALGORITHMS_MODULE ? RESOLVED_ALGORITHMS_MODULE : undefined
		},
		async load(id) {
			if (id !== RESOLVED_ALGORITHMS_MODULE) return undefined
			const entries = await listAlgorithms(root)
			return `export const algorithms = ${JSON.stringify(entries)}\n`
		},
		configureServer(server) {
			const watched = [
				path.join(root, "algorithms") + path.sep,
				path.join(root, "helpers") + path.sep,
			]
			server.watcher.on("all", (_event, file) => {
				if (!file.endsWith(".ts")) return
				if (!watched.some((folder) => file.startsWith(folder))) return
				const graph = server.environments.client.moduleGraph
				const module = graph.getModuleById(RESOLVED_ALGORITHMS_MODULE)
				if (module) graph.invalidateModule(module)
			})
		},
	}
}

const OUTPUT_FILE =
	/^output\/[A-Za-z0-9][A-Za-z0-9_-]*\/(?:[A-Za-z0-9][A-Za-z0-9_-]*_)?\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.png$/

const MAX_BYTES = 32 * 1024 * 1024

const readBody = (request: IncomingMessage): Promise<Buffer> => {
	return new Promise((resolve, reject) => {
		const chunks: Buffer[] = []
		let size = 0
		request.on("data", (chunk: Buffer) => {
			size += chunk.length
			if (size > MAX_BYTES) {
				reject(new Error("Image is too large"))
				request.destroy()
				return
			}
			chunks.push(chunk)
		})
		request.on("end", () => {
			resolve(Buffer.concat(chunks))
		})
		request.on("error", reject)
	})
}

const saveOutputPlugin = (): Plugin => {
	return {
		name: "save-output",
		configureServer(server) {
			server.middlewares.use(
				"/api/save-output",
				(
					request: IncomingMessage,
					response: ServerResponse,
					next: () => void,
				) => {
					if (request.method !== "POST") {
						next()
						return
					}

					void (async () => {
						try {
							const header = request.headers["x-output-path"]
							const relative = Array.isArray(header) ? header[0] : header
							const destination = relative
								? path.resolve(server.config.root, relative)
								: ""
							const outputRoot = path.resolve(server.config.root, "output")
							if (
								!relative ||
								!OUTPUT_FILE.test(relative) ||
								!destination.startsWith(`${outputRoot}${path.sep}`)
							) {
								response.statusCode = 400
								response.end("Invalid output path")
								return
							}

							const body = await readBody(request)
							if (body.length === 0) {
								response.statusCode = 400
								response.end("Empty image")
								return
							}

							await mkdir(path.dirname(destination), { recursive: true })
							await writeFile(destination, body)
							response.statusCode = 204
							response.end()
						} catch (error) {
							console.error(error)
							if (!response.headersSent) {
								response.statusCode = 500
								response.end("Could not save image")
							}
						}
					})()
				},
			)
		},
	}
}

export default defineConfig({
	plugins: [saveOutputPlugin(), algorithmsPlugin()],
	server: {
		// helpers/randomWord.ts: the word generator does not allow local origins (CORS)
		proxy: {
			"/word-generator": {
				target: "https://word-generator.adriencarpentier.com",
				changeOrigin: true,
				rewrite: (url) => url.replace(/^\/word-generator/, ""),
			},
		},
	},
	define: {
		__APP_VERSION__: JSON.stringify(appVersion()),
	},
	build: {
		// index.html: the explorer, at the site's root. dev.html: the page settings.ts drives.
		rolldownOptions: {
			input: {
				index: path.resolve(import.meta.dirname, "index.html"),
				dev: path.resolve(import.meta.dirname, "dev.html"),
			},
		},
	},
})
