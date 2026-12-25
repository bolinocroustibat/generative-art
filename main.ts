// Entry point of dev.html, the page settings.ts drives
import { loadAlgorithm } from "./helpers/loadAlgorithm.ts"
import { CURRENT_ALGORITHM } from "./settings.ts"

// In dev, ?algorithm=name overrides the setting (used by scripts/smoke.ts)
const queryAlgorithm = import.meta.env.DEV
	? new URLSearchParams(window.location.search).get("algorithm")
	: null
const algorithm = queryAlgorithm ?? CURRENT_ALGORITHM

console.log(`Loading algorithm: "${algorithm}"`)

loadAlgorithm(algorithm)
	.then(() => {
		console.log(`Algorithm "${algorithm}" loaded successfully.`)
	})
	.catch((error) => {
		console.error(`Failed to load algorithm "${algorithm}":`, error)
	})
