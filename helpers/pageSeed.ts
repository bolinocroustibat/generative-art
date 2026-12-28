// The seed of the page, in the URL (?seed=): with it, a page load draws the same picture again.
// p5 falls back to Math.random wherever a sketch has not seeded it (random() before randomSeed(),
// the noise table, randomSeed() without argument), so seeding Math.random seeds the whole sketch.

const SEED_PARAM = "seed"

// Kept before installSeededRandom replaces it, so that a new seed is really random
const nativeRandom = Math.random

const randomSeed = (): number => Math.floor(nativeRandom() * 2 ** 32)

const parseSeed = (value: string | null): number | undefined => {
	if (value === null || !/^\d+$/.test(value)) return undefined
	const seed = Number(value)
	return seed < 2 ** 32 ? seed : undefined
}

// A slash is allowed in a query: "paper/paper_2" reads better than "paper%2Fpaper_2"
const readableQuery = (params: URLSearchParams): string =>
	`?${params.toString().replaceAll("%2F", "/")}`

const queryWithSeed = (seed: number): string => {
	const params = new URLSearchParams(window.location.search)
	params.set(SEED_PARAM, String(seed))
	return readableQuery(params)
}

/**
 * Returns the seed in the URL, or draws one and writes it there.
 */
export const readPageSeed = (): number => {
	const params = new URLSearchParams(window.location.search)
	const existing = parseSeed(params.get(SEED_PARAM))
	if (existing !== undefined) return existing

	const seed = randomSeed()
	window.history.replaceState(null, "", queryWithSeed(seed))
	return seed
}

/**
 * Replaces Math.random with a generator (mulberry32) that starts from the seed.
 */
export const installSeededRandom = (seed: number): void => {
	// Scrambled first (murmur3 finalizer), or close seeds start with close draws
	let state = seed >>> 0
	state = Math.imul(state ^ (state >>> 16), 0x85ebca6b) >>> 0
	state = Math.imul(state ^ (state >>> 13), 0xc2b2ae35) >>> 0
	state = (state ^ (state >>> 16)) >>> 0
	Math.random = (): number => {
		state = (state + 0x6d2b79f5) >>> 0
		let t = state
		t = Math.imul(t ^ (t >>> 15), t | 1)
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
		return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
	}
}

// Set by a page that makes a new artwork its own way (the explorer, which follows its locks)
let newArtworkHandler: (() => void) | undefined

/**
 * Makes reloadWithNewSeed call the handler instead of only writing a new seed.
 */
export const setNewArtworkHandler = (handler: () => void): void => {
	newArtworkHandler = handler
}

/**
 * Writes a new seed in the URL and reloads the page, which draws a new picture.
 * A page that set a handler (setNewArtworkHandler) decides what changes instead.
 */
export const reloadWithNewSeed = (): void => {
	if (newArtworkHandler) {
		newArtworkHandler()
		return
	}
	window.location.search = queryWithSeed(randomSeed())
}
