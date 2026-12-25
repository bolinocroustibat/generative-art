import p5 from "p5"
import * as settings from "../settings.ts"

// CANVAS_WIDTH and CANVAS_HEIGHT in settings.ts are optional: commented out, the canvas takes the
// size of the window
const configuredSize = (): { width: number; height: number } | undefined => {
	const { CANVAS_WIDTH, CANVAS_HEIGHT } = settings as {
		CANVAS_WIDTH?: number
		CANVAS_HEIGHT?: number
	}
	if (CANVAS_WIDTH === undefined || CANVAS_HEIGHT === undefined)
		return undefined
	return { width: CANVAS_WIDTH, height: CANVAS_HEIGHT }
}

// A window-sized canvas draws at most as many pixels as 1500 x 960 at density 2. Above that,
// sketches that ask for density 2 get 1, so a large screen doesn't make them slower.
const MAX_PIXELS = 1500 * 960 * 2 * 2

if (typeof window !== "undefined" && !configuredSize()) {
	// pixelDensity() reads the density, pixelDensity(d) sets it
	const pixelDensity: (this: p5, density?: number) => unknown =
		p5.prototype.pixelDensity
	Object.assign(p5.prototype, {
		pixelDensity(this: p5, density?: number): unknown {
			if (density === undefined) return pixelDensity.call(this)
			const area = window.innerWidth * window.innerHeight
			const capped = area * density * density > MAX_PIXELS ? 1 : density
			return pixelDensity.call(this, capped)
		},
	})
}

// Sketches don't follow a resized window: reload the page once the resizing stops
let reloadOnResize = false
const watchResize = (width: number, height: number): void => {
	if (reloadOnResize) return
	reloadOnResize = true
	let timer: ReturnType<typeof setTimeout> | undefined
	window.addEventListener("resize", () => {
		clearTimeout(timer)
		timer = setTimeout(() => {
			if (window.innerWidth !== width || window.innerHeight !== height) {
				window.location.reload()
			}
		}, 500)
	})
}

/**
 * The canvas size: CANVAS_WIDTH x CANVAS_HEIGHT from settings.ts when set, else the window's.
 * A window-sized page reloads when the window is resized.
 */
export const getCanvasDimensions = (
	_p: p5,
): { width: number; height: number } => {
	const size = configuredSize()
	if (size) return size

	const width = window.innerWidth
	const height = window.innerHeight
	watchResize(width, height)
	return { width, height }
}
