import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { flowingTileColor } from "../../helpers/noiseMosaic.ts"
import { type Rgb, toRgb } from "../../helpers/rgbPalette.ts"

// Moving version of llgg: the same rectangle mosaic, whose noise color field flows across the
// tiles as its noise coordinates follow a circle; the black and white bars stay. At time 0 it is
// the still's picture; it loops.

// Radius of the noise circle, in noise units
const FLOW = 0.12

type Rect = { x: number; y: number; w: number; h: number }

// A tile with its alpha, followed by the bars drawn over it
type Tile = Rect & { alpha: number; bars: Rect[]; shade: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgb: Rgb[] = []
	let tiles: Tile[] = []
	let detCol = 0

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

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		const subs = [0.25, 0.33333, 0.5, 0.66666, 0.75]
		for (let i = 0; i < 60; i++) {
			const ind = p.floor(
				p.random(rects.length * 0.2, rects.length * p.random(1)) * 0.1,
			)
			const r = rects[ind]
			const mw = r.w * subs[p.floor(p.random(subs.length))]
			const mh = r.h * subs[p.floor(p.random(subs.length))]
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
		}

		// Noise scale for colors, set for a 960 px canvas
		detCol = p.random(0.002, 0.003) * (960 / p.min(p.width, p.height))
		tiles = []
		for (const r of rects) {
			const alpha = p.random(255 * p.random(1), 255) * p.random(0.5, 1)
			const shade = p.random(1) < 0.5 ? 0 : 255
			const bars: Rect[] = []
			if (p.random(1) < 0.1) bars.push({ x: r.x, y: r.y, w: r.w * 0.1, h: r.h })
			if (p.random(1) < 0.1) bars.push({ x: r.x, y: r.y, w: r.w, h: r.h * 0.1 })
			if (p.random(1) < 0.1)
				bars.push({ x: r.x + r.w * 0.9, y: r.y, w: r.w * 0.1, h: r.h })
			if (p.random(1) < 0.1)
				bars.push({ x: r.x, y: r.y + r.h * 0.9, w: r.w, h: r.h * 0.1 })

			if (p.random(1) < 0.1) {
				const cc = p.floor(p.random(4, 11) * p.random(0.5, 1.8))
				const amp = p.random(0.1, 0.9)
				if (r.w > r.h) {
					const ss = r.w / cc
					for (let j = 0; j < cc; j++)
						bars.push({ x: r.x + ss * j, y: r.y, w: ss * amp, h: r.h })
				} else {
					const ss = r.h / cc
					for (let j = 0; j < cc; j++)
						bars.push({ x: r.x, y: r.y + ss * j, w: r.w, h: ss * amp })
				}
			}
			tiles.push({ ...r, alpha, bars, shade })
		}
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		p.background(240)
		p.noStroke()
		for (const t of tiles) {
			const c = flowingTileColor(
				p,
				rgb,
				t.x * detCol,
				t.y * detCol,
				phase,
				FLOW,
			)
			p.fill(c[0], c[1], c[2], t.alpha)
			p.rect(t.x, t.y, t.w, t.h)
			if (t.bars.length === 0) continue
			p.fill(t.shade, 200)
			for (const b of t.bars) p.rect(b.x, b.y, b.w, b.h)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "llgg_motion",
	})
}

new p5(sketch)
