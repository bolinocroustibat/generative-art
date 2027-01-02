// An algorithm's id, as in the URL (?algo=), CURRENT_ALGORITHM, algorithmName and the records:
// - algorithms/paper/index.ts → "paper"
// - algorithms/paper/paper_2.ts → "paper/paper_2"
// - a moving version's id is its still's id followed by _motion: algorithms/spiral/spiral_motion.ts
//   → "spiral_motion" (still "spiral"), algorithms/order/order_3_motion.ts →
//   "order/order_3_motion" (still "order/order_3")
// No folder name ends with _motion (scripts/check-names.ts), so an id names one file.
// Plain functions with no imports: pages, scripts and vite.config.mts share them.

export const MOTION_SUFFIX = "_motion"

const endsWithMotion = (name: string): boolean =>
	name.length > MOTION_SUFFIX.length && name.endsWith(MOTION_SUFFIX)

/** The id of algorithms/<folder>/<stem>.ts */
export const algorithmId = (folder: string, stem: string): string => {
	if (stem === "index") return folder
	if (stem === `${folder}${MOTION_SUFFIX}`) return stem
	return `${folder}/${stem}`
}

/** The file of an id: algorithms/<folder>/<stem>.ts */
export const algorithmFile = (id: string): { folder: string; stem: string } => {
	const slash = id.indexOf("/")
	if (slash >= 0)
		return { folder: id.slice(0, slash), stem: id.slice(slash + 1) }
	if (endsWithMotion(id)) {
		return { folder: id.slice(0, -MOTION_SUFFIX.length), stem: id }
	}
	return { folder: id, stem: "index" }
}

export const folderOf = (id: string): string => algorithmFile(id).folder

export const isMotionId = (id: string): boolean => endsWithMotion(id)

/** "spiral_motion" → "spiral", "order/order_3_motion" → "order/order_3" */
export const stillOf = (motionId: string): string =>
	motionId.slice(0, -MOTION_SUFFIX.length)

/** "spiral" → "spiral_motion", "order/order_3" → "order/order_3_motion" */
export const motionOf = (stillId: string): string =>
	`${stillId}${MOTION_SUFFIX}`
