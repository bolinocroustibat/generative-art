/// <reference types="vite/client" />

import { algorithmFile } from "./algorithmId.ts"

// Every file of every algorithm folder, each as its own lazy chunk: a page downloads only the
// algorithm it shows. The pattern is literal so that `vite build` sees and bundles every file.
const modules = import.meta.glob("../algorithms/*/*.ts")

// "paper" → algorithms/paper/index.ts, "paper/paper_2" → algorithms/paper/paper_2.ts,
// "spiral_motion" → algorithms/spiral/spiral_motion.ts
const modulePath = (id: string): string => {
	const { folder, stem } = algorithmFile(id)
	return `../algorithms/${folder}/${stem}.ts`
}

/**
 * Imports an algorithm's entry file, which starts its sketch.
 * @throws Error if no file matches the id
 */
export const loadAlgorithm = async (id: string): Promise<void> => {
	const load = modules[modulePath(id)]
	if (!load) throw new Error(`Unknown algorithm "${id}"`)
	await load()
}
