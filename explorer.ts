// Entry point of index.html: a random algorithm with a random palette, and a panel to choose them.
// One sketch per page load: every choice rewrites the query (?algo=&palette=&seed=) and reloads.
// "Paint again" (and Space) changes the algorithm, the composition (the seed) and the colors,
// except those the user locked. Locking the composition locks the algorithm: a seed only means
// something for its own algorithm. The locks and the last palette are kept in localStorage.
// A palette chosen in the field keeps the seed; an algorithm chosen in the field draws a new one.
// ?algorithm= is still read, so older links keep working.
// A piece with a moving version (<stem>_motion.ts) gets a button that switches between the two.
import { type AlgorithmEntry, algorithms } from "virtual:algorithms"
import { OWN_PALETTE } from "./helpers/colorUtils.ts"
import { loadAlgorithm } from "./helpers/loadAlgorithm.ts"
import { showLoadingDuringSetup } from "./helpers/loader.ts"
import {
	installSeededRandom,
	readPageSeed,
	setNewArtworkHandler,
} from "./helpers/pageSeed.ts"
import { colorPalettes } from "./helpers/palettes.ts"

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

// The name the panel shows for OWN_PALETTE ("own" stays in the URL)
const OWN_PALETTE_LABEL = "Original colors"

const SOURCE_URL = "https://github.com/bolinocroustibat/generative-art"

const paletteLabel = (name: string): string =>
	name === OWN_PALETTE ? OWN_PALETTE_LABEL : name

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

type Locks = { algorithm: boolean; composition: boolean; colors: boolean }
type LockName = keyof Locks

const LOCKS_KEY = "explorer-locks"
const PALETTE_KEY = "explorer-palette"
// Nothing locked: the first press shows a new algorithm, picture and palette
const DEFAULT_LOCKS: Locks = {
	algorithm: false,
	composition: false,
	colors: false,
}

// localStorage can throw (disabled storage, private mode): the explorer works without it
const readStorage = (key: string): string | null => {
	try {
		return window.localStorage.getItem(key)
	} catch {
		return null
	}
}

const writeStorage = (key: string, value: string): void => {
	try {
		window.localStorage.setItem(key, value)
	} catch {
		// Not kept for the next page: nothing else depends on it
	}
}

const readLocks = (): Locks => {
	const stored = readStorage(LOCKS_KEY)
	if (!stored) return { ...DEFAULT_LOCKS }
	try {
		const value: unknown = JSON.parse(stored)
		if (typeof value !== "object" || value === null) return { ...DEFAULT_LOCKS }
		const flag = (name: LockName): boolean => {
			const field = Object.getOwnPropertyDescriptor(value, name)?.value
			return typeof field === "boolean" ? field : DEFAULT_LOCKS[name]
		}
		const composition = flag("composition")
		return {
			algorithm: flag("algorithm") || composition,
			composition,
			colors: flag("colors"),
		}
	} catch {
		return { ...DEFAULT_LOCKS }
	}
}

// The palette kept by a Colors lock, also across a sketch with fixed colors
const readStoredPalette = (): string | undefined => {
	const stored = readStorage(PALETTE_KEY)
	return stored && isPalette(stored) ? stored : undefined
}

const queryFor = (
	algorithm: string,
	palette: string | undefined,
	seed?: string | number,
): string => {
	const params = new URLSearchParams({ algo: algorithm })
	if (palette) params.set("palette", palette)
	if (seed !== undefined) params.set("seed", String(seed))
	// A slash is allowed in a query: "paper/paper_2" reads better than "paper%2Fpaper_2"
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

	const locks = readLocks()
	const storedPalette = readStoredPalette()
	const requested = params.get("palette")
	const palette = current.usesPalette
		? requested && isPalette(requested)
			? requested
			: ((locks.colors ? storedPalette : undefined) ?? randomPalette())
		: undefined
	// The palette a Colors lock keeps, even while a sketch with fixed colors is shown
	const keptPalette = palette ?? storedPalette
	if (palette) writeStorage(PALETTE_KEY, palette)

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
		OWN_PALETTE_LABEL,
		...paletteNames,
	])

	// The fields stay empty so their list shows every choice; the placeholder tells what is shown
	algorithmInput.placeholder = current.id
	paletteInput.placeholder = palette ? paletteLabel(palette) : "fixed palette"

	const lockButtons: Record<LockName, HTMLButtonElement> = {
		algorithm: element("explorer-lock-algorithm", HTMLButtonElement),
		composition: element("explorer-lock-composition", HTMLButtonElement),
		colors: element("explorer-lock-colors", HTMLButtonElement),
	}
	const paintAgainButton = element("explorer-paint-again", HTMLButtonElement)

	// The same piece, still or moving: same palette, same seed
	const motionButton = element("explorer-motion", HTMLButtonElement)
	const counterpart = current.counterpart
	if (counterpart) {
		motionButton.hidden = false
		motionButton.textContent = current.animated ? "■ Still" : "▶ Animated"
		motionButton.title = current.animated
			? "Show this piece without motion"
			: "Show this piece moving"
		motionButton.setAttribute("aria-pressed", String(current.animated))
		motionButton.addEventListener("click", () => {
			navigate(counterpart, palette, seed)
		})
	}
	for (const control of [paletteInput, lockButtons.colors]) {
		control.disabled = !current.usesPalette
	}

	const showLocks = (): void => {
		for (const name of Object.keys(lockButtons) as LockName[]) {
			const button = lockButtons[name]
			button.setAttribute("aria-pressed", String(locks[name]))
			button.textContent = locks[name] ? "🔒" : "🔓"
		}
		// Nothing would change: same algorithm, same shapes, and colors kept or fixed
		paintAgainButton.disabled =
			locks.algorithm &&
			locks.composition &&
			(locks.colors || !current.usesPalette)
	}

	const setLock = (name: LockName, locked: boolean): void => {
		locks[name] = locked
		// A composition only exists for its own algorithm
		if (name === "composition" && locked) locks.algorithm = true
		if (name === "algorithm" && !locked) locks.composition = false
		writeStorage(LOCKS_KEY, JSON.stringify(locks))
		showLocks()
	}

	for (const name of Object.keys(lockButtons) as LockName[]) {
		lockButtons[name].addEventListener("click", () => {
			setLock(name, !locks[name])
		})
	}
	showLocks()

	const paintAgain = (): void => {
		const entry = locks.algorithm ? current : pick(algorithms, current)
		if (!entry) return
		const nextPalette = !entry.usesPalette
			? undefined
			: locks.colors && keptPalette
				? keptPalette
				: randomPalette(palette)
		navigate(entry.id, nextPalette, locks.composition ? seed : undefined)
	}
	paintAgainButton.addEventListener("click", paintAgain)

	// A choice made in a field is kept by the next "Paint again"
	algorithmInput.addEventListener("change", () => {
		const entry = algorithmsById.get(algorithmInput.value.trim())
		if (!entry) return
		setLock("algorithm", true)
		navigate(entry.id, paletteFor(entry, keptPalette))
	})
	paletteInput.addEventListener("change", () => {
		const typed = paletteInput.value.trim()
		const name = typed === OWN_PALETTE_LABEL ? OWN_PALETTE : typed
		if (!isPalette(name)) return
		setLock("colors", true)
		navigate(current.id, name, seed)
	})

	const versionLink = document.createElement("a")
	versionLink.href = SOURCE_URL
	versionLink.target = "_blank"
	versionLink.rel = "noopener"
	versionLink.title = "Source code"
	versionLink.textContent = `Version ${__APP_VERSION__}`
	element("explorer-version", HTMLElement).replaceChildren(versionLink)

	// Keys typed in the panel don't reach the sketch: "s" saves, space regenerates
	const panel = element("explorer-panel", HTMLDetailsElement)
	// Folded stays folded across reloads
	panel.open = readStorage("explorer-open") !== "false"
	panel.addEventListener("toggle", () => {
		writeStorage("explorer-open", String(panel.open))
	})
	for (const type of ["keydown", "keyup", "keypress"]) {
		panel.addEventListener(type, (event) => event.stopPropagation())
	}

	// Space in the sketch does what the button does
	setNewArtworkHandler(paintAgain)

	// The algorithm and the palette are picked: from here on, randomness follows the seed
	installSeededRandom(seed)
	showLoadingDuringSetup()
	await loadAlgorithm(current.id)
}

start().catch((error) => {
	console.error("Explorer failed to start:", error)
})
