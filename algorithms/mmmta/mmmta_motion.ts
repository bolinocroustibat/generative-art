import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	paletteRgb,
	type Rgb,
	rgbaString,
	toRgb,
} from "../../helpers/rgbPalette.ts"

// Moving version of mmmta: the same rectangles, each holding a polygon inscribed in a circle.
// The polygons turn slowly inside their rectangles: the small ones a whole turn per loop, the
// larger ones swinging back and forth. At time 0 it is the still's picture; it loops.

// Drawn in a 960 x 960 space, stretched to the canvas
const SIZE = 960
// Polygons smaller than this (diameter, in sketch units) make whole turns
const SMALL = 90

type Rect = { x: number; y: number; w: number; h: number }

type Poly = {
	cx: number
	cy: number
	fill: string
	// Corners relative to the centre
	corners: [number, number][]
	// Whole turns per loop (0 for a swing), swing in radians, and phase
	turns: number
	swing: number
	offset: number
}

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let polys: Poly[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		rgb = toRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		build()
	}

	// Polygon through a sparse random subset of points on a circle
	const cir = (x: number, y: number, s: number, fill: string): void => {
		const r = s * 0.5
		const res = Math.trunc(r * Math.PI * 0.8)
		const da = p.TWO_PI / res
		const id = p.random(p.TWO_PI)
		const corners: [number, number][] = []
		for (let i = 0; i < res; i++) {
			if (p.random(1) < 0.1) {
				const a = da * i + id
				corners.push([Math.cos(a) * r, Math.sin(a) * r])
			}
		}
		if (corners.length < 3) return
		polys.push({
			cx: x,
			cy: y,
			fill,
			corners,
			turns: s < SMALL ? 1 : 0,
			swing: 0,
			offset: 0,
		})
	}

	// The still's random calls, in the same order; the polygons are stored
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		polys = []

		const bb = 60
		const rects: Rect[] = [{ x: bb, y: bb, w: SIZE - bb * 2, h: SIZE - bb * 2 }]
		for (let i = 0; i < 40; i++) {
			const ind = Math.trunc(p.random(rects.length))
			const r = rects[ind]
			if (p.random(1) < 0.5) {
				const ww = r.w * p.random(0.25, 0.75)
				rects.push({ x: r.x, y: r.y, w: ww, h: r.h })
				rects.push({ x: r.x + ww, y: r.y, w: r.w - ww, h: r.h })
			} else {
				const hh = r.h * p.random(0.25, 0.75)
				rects.push({ x: r.x, y: r.y, w: r.w, h: hh })
				rects.push({ x: r.x, y: r.y + hh, w: r.w, h: r.h - hh })
			}
			rects.splice(ind, 1)
		}

		for (const r of rects) {
			const c = paletteRgb(rgb, p.random(rgb.length), 0.9)
			cir(
				r.x + r.w * 0.5,
				r.y + r.h * 0.5,
				Math.min(r.w, r.h) * 0.8,
				rgbaString(c, 220),
			)
		}

		// Motion only, after all of the still's random calls
		for (const poly of polys) {
			const dir = p.random(1) < 0.5 ? -1 : 1
			poly.turns *= dir
			poly.swing = dir * p.random(0.35, 0.6)
			poly.offset = p.random(p.TWO_PI)
		}
	}

	p.draw = (): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "#fff"
		ctx.fillRect(0, 0, p.width, p.height)
		// Each polygon turns in the 960 space, then is stretched with it, so it stays inside
		// the ellipse inscribed in its rectangle
		ctx.setTransform(p.width / SIZE, 0, 0, p.height / SIZE, 0, 0)
		for (const poly of polys) {
			const a =
				poly.turns !== 0
					? poly.turns * phase
					: poly.swing * (Math.sin(phase + poly.offset) - Math.sin(poly.offset))
			const c = Math.cos(a)
			const s = Math.sin(a)
			ctx.beginPath()
			for (const [x, y] of poly.corners) {
				ctx.lineTo(poly.cx + x * c - y * s, poly.cy + x * s + y * c)
			}
			ctx.closePath()
			ctx.fillStyle = poly.fill
			ctx.fill()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "mmmta_motion",
	})
}

new p5(sketch)
