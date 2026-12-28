// Values that vite.config.mts provides at build time

// The site's version: the git tag when deployed, else `git describe` (for example aff8a3d-dirty)
declare const __APP_VERSION__: string

// Served by the algorithms plugin
declare module "virtual:algorithms" {
	export type AlgorithmEntry = {
		// "paper" for algorithms/paper/index.ts, "paper/paper_2" for algorithms/paper/paper_2.ts
		id: string
		// false for a sketch with fixed colors: a palette changes nothing
		usesPalette: boolean
		// true for a moving version: a variant file named <stem>_motion.ts
		animated: boolean
		// The other version of the same piece: the moving one for a still, the still for a
		// moving one ("spiral" ↔ "spiral/spiral_motion"). Absent when there is none.
		counterpart?: string
	}

	// Every runnable sketch, sorted by id, case ignored
	export const algorithms: AlgorithmEntry[]
}
