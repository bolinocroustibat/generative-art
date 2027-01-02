import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { createWarp, rgba } from "../../helpers/qudes.ts"

// Moving version of razones: the same checkerboard of discs and the same quadtree of targets,
// seen through the same noise warp. The two noise fields of the warp (the direction and the
// length of each push) drift along small circles, so the discs and squares swim and wobble.
// At time 0 it is the still's picture; it loops.

// Radius of the circles the two warp fields drift along, in noise units
const ANGLE_DRIFT = 0.04
const LENGTH_DRIFT = 0.15
// Length of the warp's push, in units
const AMPLITUDE = 48
// Spacing of the grid the change of the warp is sampled on, in units, and its margin
const STEP = 10
const MARGIN = 120

type Rect = { x: number; y: number; w: number; h: number }

// A warped shape: its points before the warp, and where the still's warp puts them
type Shape = {
	base: Float32Array
	warped: Float32Array
	fill: string
	stroke: string | null
	// A disc: the first point is its center, the others its rim
	disc: boolean
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	const warp = createWarp(p, AMPLITUDE)
	let ready = false
	let shapes: Shape[] = []
	let unit = 1
	// The warp field's grid: columns, rows, and the push at time 0 on each node
	let cols = 0
	let rows = 0
	let push0: Float32Array = new Float32Array(0)
	let delta: Float32Array = new Float32Array(0)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const build = (): void => {
		ready = false
		shapes = []
		p.randomSeed(seed)
		p.noiseSeed(seed)
		warp.reset()
		// Drawn in a space 960 units on the short side, scaled to the canvas
		unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit

		let fill = "#fff"
		let stroke: string | null = null
		// Whether a shape reaching r units around (x, y) can show on the canvas
		const visible = (x: number, y: number, r: number): boolean => {
			const m = r + AMPLITUDE + 4
			return x + m > 0 && x - m < width && y + m > 0 && y - m < height
		}
		const store = (base: number[], disc: boolean): void => {
			const warped = new Float32Array(base.length)
			for (let k = 0; k < base.length; k += 2) {
				const q = warp.desform(base[k], base[k + 1])
				warped[k] = q.x
				warped[k + 1] = q.y
			}
			shapes.push({
				base: new Float32Array(base),
				warped,
				fill,
				stroke,
				disc,
			})
		}
		// The same points as the warp's circle and vrect
		const circle = (x: number, y: number, s: number): void => {
			const r = s * 0.5
			if (!visible(x, y, r)) return
			const cc = Math.floor(Math.max(8, r * Math.PI))
			const da = p.TAU / cc
			const base = [x, y]
			for (let i = 0; i < cc; i++) {
				base.push(x + Math.cos(da * i) * r, y + Math.sin(da * i) * r)
			}
			store(base, true)
		}
		const vline = (
			base: number[],
			x1: number,
			y1: number,
			x2: number,
			y2: number,
		): void => {
			const cc = Math.max(Math.floor(p.dist(x1, y1, x2, y2) * 0.2), 2)
			for (let i = 0; i < cc; i++) {
				const v = i / (cc - 1)
				base.push(p.lerp(x1, x2, v), p.lerp(y1, y2, v))
			}
		}
		const vrect = (x: number, y: number, w: number, h: number): void => {
			if (!visible(x, y, Math.hypot(w, h) * 0.5)) return
			const x1 = x - w * 0.5
			const y1 = y - h * 0.5
			const x2 = x + w * 0.5
			const y2 = y + h * 0.5
			const base: number[] = []
			vline(base, x1, y1, x2, y1)
			vline(base, x2, y1, x2, y2)
			vline(base, x2, y2, x1, y2)
			vline(base, x1, y2, x1, y1)
			store(base, false)
		}

		// Checkerboard of warped black and white discs with a colored dot
		const cc = p.floor(p.random(120, 180) * 0.15)
		const ww = width / cc
		const hh = height / cc
		for (let j = -5; j < cc + 5; j++) {
			for (let i = -5; i < cc + 5; i++) {
				fill = (i + j) % 2 === 0 ? "#000" : "#fff"
				circle(i * ww, j * hh, p.min(ww, hh) * 0.98)
				fill = rcol()
				circle(i * ww, j * hh, p.min(ww, hh) * 0.28)
				if (p.random(1) < 0.9) continue
				fill = rcol()
				vrect(i * ww, j * hh, ww * 0.98, hh * 0.98)
			}
		}

		// Random quadtree, one target of discs and squares per cell
		const rects: Rect[] = [
			{ x: width * 0.5, y: height * 0.5, w: width, h: height },
		]
		const sub = p.floor(p.random(200))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const w1 = r.w * 0.5
			const w2 = r.w - w1
			const h1 = r.h * 0.5
			const h2 = r.h - h1
			rects.push({
				x: r.x - r.w * 0.5 + w1 * 0.5,
				y: r.y - r.h * 0.5 + h1 * 0.5,
				w: w1,
				h: h1,
			})
			rects.push({
				x: r.x + r.w * 0.5 - w2 * 0.5,
				y: r.y - r.h * 0.5 + h1 * 0.5,
				w: w2,
				h: h1,
			})
			rects.push({
				x: r.x + r.w * 0.5 - w2 * 0.5,
				y: r.y + r.h * 0.5 - h2 * 0.5,
				w: w2,
				h: h2,
			})
			rects.push({
				x: r.x - r.w * 0.5 + w1 * 0.5,
				y: r.y + r.h * 0.5 - h2 * 0.5,
				w: w1,
				h: h2,
			})
			rects.splice(ind, 1)
		}

		for (const r of rects) {
			stroke = rgba(p, rcol(), 24)
			fill = rcol()
			circle(r.x, r.y, p.min(r.w, r.h) * 0.8)
			fill = rcol()
			p.random(1)
			vrect(r.x, r.y, r.w * 0.5, r.h * 0.5)
			fill = rcol()
			circle(r.x, r.y, p.min(r.w, r.h) * 0.49)
			fill = rcol()
			if (p.random(1) < 0.1) vrect(r.x, r.y, r.w * 0.1, r.h * 0.1)
		}

		// The warp's push on a grid over the canvas, at time 0
		cols = Math.ceil((width + 2 * MARGIN) / STEP) + 1
		rows = Math.ceil((height + 2 * MARGIN) / STEP) + 1
		push0 = samplePush(0)
		delta = new Float32Array(push0.length)
		ready = true
	}

	// The warp's push (x, y) on each grid node, with both noise fields drifted to the phase
	const samplePush = (phase: number): Float32Array => {
		const { desAng, detAng, desDes, detDes } = warp.field()
		const ax = ANGLE_DRIFT * Math.sin(phase)
		const ay = ANGLE_DRIFT * (1 - Math.cos(phase))
		const lx = LENGTH_DRIFT * Math.sin(phase)
		const ly = LENGTH_DRIFT * (1 - Math.cos(phase))
		const out = new Float32Array(cols * rows * 2)
		let o = 0
		for (let j = 0; j < rows; j++) {
			const y = j * STEP - MARGIN
			for (let i = 0; i < cols; i++) {
				const x = i * STEP - MARGIN
				const ang =
					simplexNoise(desAng + x * detAng + ax, desAng + y * detAng + ay) *
					p.TAU *
					2
				const des =
					simplexNoise(desDes + x * detDes + lx, desDes + y * detDes + ly) *
					AMPLITUDE
				out[o++] = Math.cos(ang) * des
				out[o++] = Math.sin(ang) * des
			}
		}
		return out
	}

	p.draw = (): void => {
		if (!ready) return
		const push = samplePush(loopPhase(p))
		for (let k = 0; k < push.length; k++) delta[k] = push[k] - push0[k]

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "#fff"
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.setTransform(unit, 0, 0, unit, 0, 0)
		ctx.lineWidth = 1
		const maxI = cols - 1.001
		const maxJ = rows - 1.001
		// Where the moving warp puts point k of a shape: its place at time 0, plus the change of
		// the push, interpolated on the grid
		let px = 0
		let py = 0
		const place = (s: Shape, k: number): void => {
			const gi = Math.min(Math.max((s.base[k] + MARGIN) / STEP, 0), maxI)
			const gj = Math.min(Math.max((s.base[k + 1] + MARGIN) / STEP, 0), maxJ)
			const i = gi | 0
			const j = gj | 0
			const fx = gi - i
			const fy = gj - j
			const a = (j * cols + i) * 2
			const b = a + cols * 2
			const w00 = (1 - fx) * (1 - fy)
			const w10 = fx * (1 - fy)
			const w01 = (1 - fx) * fy
			const w11 = fx * fy
			px =
				s.warped[k] +
				delta[a] * w00 +
				delta[a + 2] * w10 +
				delta[b] * w01 +
				delta[b + 2] * w11
			py =
				s.warped[k + 1] +
				delta[a + 1] * w00 +
				delta[a + 3] * w10 +
				delta[b + 1] * w01 +
				delta[b + 3] * w11
		}
		const rim = new Float32Array(4096)
		for (const s of shapes) {
			const n = s.base.length
			const start = s.disc ? 2 : 0
			let points = rim
			if (n > points.length) points = new Float32Array(n)
			for (let k = 0; k < n; k += 2) {
				place(s, k)
				points[k] = px
				points[k + 1] = py
			}
			ctx.beginPath()
			ctx.moveTo(points[start], points[start + 1])
			for (let k = start + 2; k < n; k += 2)
				ctx.lineTo(points[k], points[k + 1])
			ctx.closePath()
			ctx.fillStyle = s.fill
			ctx.fill()
			if (!s.stroke) continue
			// A disc is a fan of triangles, each stroked: its spokes show
			if (s.disc) {
				for (let k = 2; k < n; k += 2) {
					ctx.moveTo(points[0], points[1])
					ctx.lineTo(points[k], points[k + 1])
				}
			}
			ctx.strokeStyle = s.stroke
			ctx.stroke()
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "razones_motion",
	})
}

new p5(sketch)
