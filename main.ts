// Main entry point for the generative art project
import { CURRENT_ALGORITHM } from "./settings"

// In dev, ?algorithm=name overrides the setting (used by scripts/smoke.ts)
const queryAlgorithm = import.meta.env.DEV
	? new URLSearchParams(window.location.search).get("algorithm")
	: null
const algorithm = queryAlgorithm ?? CURRENT_ALGORITHM

console.log(`Loading algorithm: "${algorithm}"`)

// Handle file paths within algorithm folders
const algorithmPath = algorithm.includes("/")
	? `./algorithms/${algorithm}.ts`
	: `./algorithms/${algorithm}/index.ts`

// Dynamically import the selected algorithm
import(/* @vite-ignore */ algorithmPath)
	.then(() => {
		console.log(`Algorithm "${algorithm}" loaded successfully.`)
	})
	.catch((error) => {
		console.error(`Failed to load algorithm "${algorithm}":`, error)
	})
