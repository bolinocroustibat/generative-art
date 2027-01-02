import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { flowingTileColor } from "../../helpers/noiseMosaic.ts"
import { type Rgb, toRgb } from "../../helpers/rgbPalette.ts"

// Moving version of moisai: the same two layers of quadtree mosaic tiles, whose noise color
// fields flow across the tiles as their noise coordinates follow a circle. At time 0 it is the
// still's picture; it loops.
// Drawn in a space whose short side is 960, scaled to the canvas.

// Radius of the noise circle, in noise units
const FLOW = 0.12

type Rect = { x: number; y: number; w: number; h: number }
type Tile = Rect & { alpha: number }
type Layer = { det: number; tiles: Tile[] }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgb: Rgb[] = []
	let layers: Layer[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		rgb = toRgb(p, colors)
		seed = p.floor(p.random(999999))
		build()
	}

	const subdivide = (W: number, H: number, sub: number): Rect[] => {
		const rects: Rect[] = [{ x: 10, y: 10, w: W - 20, h: H - 20 }]
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(
				p.random(rects.length * 0.2, rects.length * p.random(1)) * 0.1,
			)
			const r = rects[ind]
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: mw, h: mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: mh })
			rects.splice(ind, 1)
		}
		return rects
	}

	// The tiles with their alphas, in the order the still paints them
	const layer = (rects: Rect[], alphaScale: number): Layer => {
		const det = p.random(0.002, 0.003)
		const tiles = rects.map(
			(r): Tile => ({
				...r,
				alpha: p.random(255 * p.random(1), 255) * p.random(0.5, 1) * alphaScale,
			}),
		)
		return { det, tiles }
	}

	const unit = (): number => p.min(p.width, p.height) / 960

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const k = unit()
		const W = p.width / k
		const H = p.height / k
		layers = [layer(subdivide(W, H, 120), 1)]
		layers.push(layer(subdivide(W, H, 20), 0.5))
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		p.push()
		p.background(240)
		p.scale(unit())
		p.noStroke()
		for (const { det, tiles } of layers) {
			for (const r of tiles) {
				const c = flowingTileColor(p, rgb, r.x * det, r.y * det, phase, FLOW)
				p.fill(c[0], c[1], c[2], r.alpha)
				p.rect(r.x + 1, r.y + 1, r.w - 2, r.h - 2)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "moisai_motion",
	})
}

new p5(sketch)
