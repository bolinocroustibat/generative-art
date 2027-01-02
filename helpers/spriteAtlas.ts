// Side of an atlas page, and the empty gap between sprites in it
const ATLAS_SIDE = 4096
const ATLAS_GAP = 2

/** A sprite's size, and where packSprites puts it: atlas page and top-left corner in it */
export type AtlasSprite = {
	w: number
	h: number
	page: number
	sx: number
	sy: number
}

/**
 * Shelf packing, tallest first, into as many atlas pages as needed: sets each sprite's page, sx
 * and sy, and returns the empty pages, to draw the sprites in once and copy them from each frame.
 */
export const packSprites = (sprites: AtlasSprite[]): HTMLCanvasElement[] => {
	const order = [...sprites].sort((a, b) => b.h - a.h)
	const heights: number[] = []
	let page = 0
	let x = 0
	let y = 0
	let shelf = 0
	for (const s of order) {
		if (x + s.w > ATLAS_SIDE) {
			y += shelf + ATLAS_GAP
			x = 0
			shelf = 0
		}
		if (y + s.h > ATLAS_SIDE) {
			heights.push(y)
			page++
			x = 0
			y = 0
			shelf = 0
		}
		s.page = page
		s.sx = x
		s.sy = y
		x += s.w + ATLAS_GAP
		shelf = Math.max(shelf, s.h)
	}
	heights.push(y + shelf)
	return heights.map((h) => {
		const canvas = document.createElement("canvas")
		canvas.width = ATLAS_SIDE
		canvas.height = Math.max(1, h)
		return canvas
	})
}
