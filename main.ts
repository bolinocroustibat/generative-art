// Entry point of dev.html, the page settings.ts drives
import { loadAlgorithm } from "./helpers/loadAlgorithm.ts"
import { showLoadingDuringSetup } from "./helpers/loader.ts"
import { installSeededRandom, readPageSeed } from "./helpers/pageSeed.ts"
import { CURRENT_ALGORITHM } from "./settings.ts"

// In dev, ?algorithm=name overrides the setting (used by scripts/smoke.ts)
const queryAlgorithm = import.meta.env.DEV
	? new URLSearchParams(window.location.search).get("algorithm")
	: null
const algorithm = queryAlgorithm ?? CURRENT_ALGORITHM

// ?seed= draws the same picture again; without it, a new seed is drawn and written in the URL
const seed = readPageSeed()
installSeededRandom(seed)

console.log(`Loading algorithm: "${algorithm}" (seed ${seed})`)

showLoadingDuringSetup()
loadAlgorithm(algorithm)
	.then(() => {
		console.log(`Algorithm "${algorithm}" loaded successfully.`)
	})
	.catch((error) => {
		console.error(`Failed to load algorithm "${algorithm}":`, error)
	})
