// Served by the algorithms plugin in vite.config.mts
declare module "virtual:algorithms" {
	export type AlgorithmEntry = {
		// "paper" for algorithms/paper/index.ts, "paper/paper2" for algorithms/paper/paper2.ts
		id: string
		// false for a sketch with fixed colors: a palette changes nothing
		usesPalette: boolean
	}

	// Every runnable sketch, sorted by id, case ignored
	export const algorithms: AlgorithmEntry[]
}
