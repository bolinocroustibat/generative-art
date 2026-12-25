// Entry point of index.html: a random algorithm with a random palette, and a panel to choose them.
// One sketch per page load: every choice rewrites the query (?algo=&palette=&seed=) and reloads.
// A new palette keeps the seed; a new algorithm draws a new one.
// ?algorithm= is still read, so older links keep working.
import { type AlgorithmEntry, algorithms } from "virtual:algorithms"
import { colorPalettes } from "./data/colorsPalettes.ts"
import { OWN_PALETTE } from "./helpers/colorUtils.ts"
import { loadAlgorithm } from "./helpers/loadAlgorithm.ts"
import { installSeededRandom, readPageSeed } from "./helpers/pageSeed.ts"

const paletteNames = Object.keys(colorPalettes).sort((a, b) =>
	a.toLowerCase().localeCompare(b.toLowerCase()),
)
const algorithmsById = new Map(algorithms.map((entry) => [entry.id, entry]))

// The page's own choices stay random once the sketch's seeded Math.random is installed
const nativeRandom = Math.random

const pick = <T>(items: readonly T[], exclude?: T): T | undefined => {
	const choices =
		items.length > 1 ? items.filter((item) => item !== exclude) : items
	return choices[Math.floor(nativeRandom() * choices.length)]
}

const randomPalette = (exclude?: string): string | undefined =>
	pick(paletteNames, exclude)

const isPalette = (name: string): boolean =>
	name === OWN_PALETTE || Object.hasOwn(colorPalettes, name)

// The palette to keep when the algorithm changes: none for a sketch with fixed colors
const paletteFor = (
	entry: AlgorithmEntry,
	palette: string | undefined,
): string | undefined => {
	if (!entry.usesPalette) return undefined
	return palette ?? randomPalette()
}

const queryFor = (
	algorithm: string,
	palette: string | undefined,
	seed?: string | number,
): string => {
	const params = new URLSearchParams({ algo: algorithm })
	if (palette) params.set("palette", palette)
	if (seed !== undefined) params.set("seed", String(seed))
	// A slash is allowed in a query: "paper/paper2" reads better than "paper%2Fpaper2"
	return `?${params.toString().replaceAll("%2F", "/")}`
}

const navigate = (
	algorithm: string,
	palette: string | undefined,
	seed?: number,
): void => {
	window.location.search = queryFor(algorithm, palette, seed)
}

const element = <T extends HTMLElement>(id: string, type: new () => T): T => {
	const node = document.getElementById(id)
	if (!(node instanceof type)) throw new Error(`Missing element #${id}`)
	return node
}

const fillList = (list: HTMLDataListElement, values: string[]): void => {
	list.replaceChildren(
		...values.map((value) => {
			const option = document.createElement("option")
			option.value = value
			return option
		}),
	)
}

const start = async (): Promise<void> => {
	const params = new URLSearchParams(window.location.search)
	const current =
		algorithmsById.get(params.get("algo") ?? params.get("algorithm") ?? "") ??
		pick(algorithms)
	if (!current) throw new Error("No algorithm to show")

	const requested = params.get("palette")
	const palette = current.usesPalette
		? requested && isPalette(requested)
			? requested
			: randomPalette()
		: undefined

	// The URL shows what is on screen before the sketch reads it (getColorPalette, `s`, `v`)
	window.history.replaceState(
		null,
		"",
		queryFor(current.id, palette, params.get("seed") ?? undefined),
	)
	// Checks the seed, or draws one and writes it in the URL
	const seed = readPageSeed()

	const algorithmInput = element("explorer-algorithm", HTMLInputElement)
	const paletteInput = element("explorer-palette", HTMLInputElement)
	fillList(
		element("explorer-algorithms", HTMLDataListElement),
		algorithms.map((entry) => entry.id),
	)
	fillList(element("explorer-palettes", HTMLDataListElement), [
		OWN_PALETTE,
		...paletteNames,
	])

	// The fields stay empty so their list shows every choice; the placeholder tells what is shown
	algorithmInput.placeholder = current.id
	paletteInput.placeholder = palette ?? "fixed palette"

	algorithmInput.addEventListener("change", () => {
		const entry = algorithmsById.get(algorithmInput.value.trim())
		if (entry) navigate(entry.id, paletteFor(entry, palette))
	})
	paletteInput.addEventListener("change", () => {
		const name = paletteInput.value.trim()
		if (isPalette(name)) navigate(current.id, name, seed)
	})

	const randomPaletteButton = element(
		"explorer-random-palette",
		HTMLButtonElement,
	)
	const ownPaletteButton = element("explorer-own-palette", HTMLButtonElement)
	for (const control of [paletteInput, randomPaletteButton, ownPaletteButton]) {
		control.disabled = !current.usesPalette
	}

	element("explorer-random-algorithm", HTMLButtonElement).addEventListener(
		"click",
		() => {
			const entry = pick(algorithms, current)
			if (entry) navigate(entry.id, paletteFor(entry, palette))
		},
	)
	randomPaletteButton.addEventListener("click", () => {
		navigate(current.id, randomPalette(palette), seed)
	})
	element("explorer-random-both", HTMLButtonElement).addEventListener(
		"click",
		() => {
			const entry = pick(algorithms, current)
			if (entry) navigate(entry.id, paletteFor(entry, undefined))
		},
	)
	ownPaletteButton.addEventListener("click", () => {
		navigate(current.id, OWN_PALETTE, seed)
	})

	element("explorer-version", HTMLElement).textContent =
		`Version ${__APP_VERSION__}`

	// Keys typed in the panel don't reach the sketch: "s" saves, space regenerates
	const panel = element("explorer-panel", HTMLElement)
	for (const type of ["keydown", "keyup", "keypress"]) {
		panel.addEventListener(type, (event) => event.stopPropagation())
	}

	// The algorithm and the palette are picked: from here on, randomness follows the seed
	installSeededRandom(seed)
	await loadAlgorithm(current.id)
}

start().catch((error) => {
	console.error("Explorer failed to start:", error)
})
