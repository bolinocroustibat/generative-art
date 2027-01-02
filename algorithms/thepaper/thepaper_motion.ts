import p5 from "p5"
import {
	type AtlasSprite,
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	packSprites,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of thepaper: the same striped paper squares between the dotted grid and the
// line patches and balls. Each square swings back and forth about its center, at its own phase;
// the grid, the lines and the balls stay. The squares are drawn once into atlas pages and turned
// with drawImage each frame. At time 0 it is the still's picture; it loops.

type Rgb = [number, number, number]

type Rect = { x: number; y: number; w: number; h: number; col: Rgb; a: number }

type Mark = AtlasSprite & {
	x: number
	y: number
	a: number
	rects: Rect[]
	swing: number
	offset: number
}

// Empty pixels around each square in its sprite, and the sprites' resolution: drawn twice as
// fine and scaled down, the thin stripes keep the still's smooth edges
const PAD = 2
const SPRITE_SCALE = 2

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let marks: Mark[] = []
	let pages: HTMLCanvasElement[] = []
	let under: HTMLCanvasElement | null = null
	let over: HTMLCanvasElement | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const layer = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
		const canvas = document.createElement("canvas")
		canvas.width = p.width
		canvas.height = p.height
		const ctx = canvas.getContext("2d")
		if (!ctx) throw new Error("2D canvas is not available")
		return [canvas, ctx]
	}

	// The still's random calls, in the same order: the grid goes under the squares, the lines
	// and balls over them, and each square is stored as its rectangles
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		let ctx: CanvasRenderingContext2D
		;[under, ctx] = layer()
		const bg = rcol()
		ctx.fillStyle = rgba(bg, 255)
		ctx.fillRect(0, 0, p.width, p.height)

		// Drawn for a 960 px canvas: pixel constants scale with the canvas
		const sc = p.min(p.width, p.height) / 960
		const black: Rgb = [0, 0, 0]
		const white: Rgb = [255, 255, 255]

		const ss = 30 * sc
		for (let yy = 0; yy < p.height + ss; yy += ss) {
			for (let xx = 0; xx < p.width + ss; xx += ss) {
				fillRect(ctx, xx, yy, 2 * sc, 2 * sc, white, 40)
				fillRect(ctx, xx, yy, 20 * sc, 20 * sc, white, 10)
			}
		}

		marks = []
		const cc = 200
		for (let i = 0; i < cc; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const a = p.random(p.TWO_PI)
			const rects = rr(
				p.random(80, p.random(100, 220)) * 0.8 * sc,
				p.floor(p.random(6, 20)),
				p.random(0.1, 0.9),
			)
			let half = 0
			for (const r of rects) {
				half = Math.max(half, -r.x, -r.y, r.x + r.w, r.y + r.h)
			}
			const side = Math.ceil(half * 2 * SPRITE_SCALE) + PAD * 2
			marks.push({
				x,
				y,
				a,
				rects,
				swing: 0,
				offset: 0,
				w: side,
				h: side,
				page: 0,
				sx: 0,
				sy: 0,
			})
		}

		;[over, ctx] = layer()
		const ll = p.floor(p.random(2, 10) * p.random(1, 2))
		for (let i = 0; i < ll; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(240) * sc
			const c = p.floor(p.random(2, 30))
			for (let j = 0; j < c; j++) {
				fillRect(ctx, x, y + 4 * sc * j, s, 1.5 * sc, black, 255)
			}
		}

		for (let i = 0; i < 50; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(100) * sc
			ellipse(
				ctx,
				x + s * p.random(-0.1, 0.1),
				y + s * p.random(-0.1, 0.1),
				s * 1.1,
				black,
				16,
			)
			ellipse(ctx, x, y, s, rcol(), 255)
			arc2(ctx, x, y, s * 0.82, s, white, 0, 20)
			arc2(ctx, x, y, s * 0.2, s, black, 0, 20)
			arc2(ctx, x, y, s, s * 1.6, black, 30, 0)
		}

		// Motion only, after all of the still's random calls
		for (const m of marks) {
			const dir = p.random(1) < 0.5 ? -1 : 1
			m.swing = dir * p.random(0.25, 0.5)
			m.offset = p.random(p.TWO_PI)
		}

		pages = packSprites(marks)
		for (const m of marks) {
			const pctx = pages[m.page].getContext("2d")
			if (!pctx) continue
			pctx.setTransform(
				SPRITE_SCALE,
				0,
				0,
				SPRITE_SCALE,
				m.sx + m.w / 2,
				m.sy + m.h / 2,
			)
			for (const r of m.rects) fillRect(pctx, r.x, r.y, r.w, r.h, r.col, r.a)
		}
	}

	// A striped square about its center, as rectangles
	const rr = (s: number, cc: number, amp: number): Rect[] => {
		const rects: Rect[] = []
		const black: Rgb = [0, 0, 0]
		if (p.random(1) < 0.8) {
			rects.push({
				x: -s * 0.5,
				y: -s * 0.5,
				w: s,
				h: s,
				col: [255, 255, 255],
				a: 255,
			})
		}
		const dw = s / cc
		const ww = dw * amp
		// An accent fill that the stripes overwrite, kept for the same sequence
		if (p.random(1) < 0.02) rcol()
		const ss = 1.04
		for (let i = 0; i < cc; i++) {
			rects.push({
				x: -s * 0.5 * ss + dw * ss * i,
				y: -s * 0.5 * ss,
				w: ww * ss,
				h: s * ss,
				col: black,
				a: 20,
			})
			rects.push({
				x: -s * 0.5 + dw * i,
				y: -s * 0.5,
				w: ww,
				h: s,
				col: black,
				a: 255,
			})
		}
		return rects
	}

	p.draw = (): void => {
		if (!under || !over) return
		const phase = loopPhase(p)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.imageSmoothingQuality = "high"
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(under, 0, 0)
		for (const m of marks) {
			const a =
				m.a + m.swing * (Math.sin(phase + m.offset) - Math.sin(m.offset))
			const c = Math.cos(a)
			const s = Math.sin(a)
			const k = 1 / SPRITE_SCALE
			ctx.setTransform(c * k, s * k, -s * k, c * k, m.x, m.y)
			ctx.drawImage(
				pages[m.page],
				m.sx,
				m.sy,
				m.w,
				m.h,
				-m.w / 2,
				-m.h / 2,
				m.w,
				m.h,
			)
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(over, 0, 0)
	}

	const fillRect = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		w: number,
		h: number,
		col: Rgb,
		alpha: number,
	): void => {
		ctx.fillStyle = rgba(col, alpha)
		ctx.fillRect(x, y, w, h)
	}

	const ellipse = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		s: number,
		col: Rgb,
		alpha: number,
	): void => {
		ctx.fillStyle = rgba(col, alpha)
		ctx.beginPath()
		ctx.arc(x, y, Math.abs(s) * 0.5, 0, p.TWO_PI)
		ctx.fill()
	}

	// Ring between diameters s1 (alpha alp1) and s2 (alpha alp2), with a linear fade
	const arc2 = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = Math.abs(s1) * 0.5
		const r2 = Math.abs(s2) * 0.5
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, p.TWO_PI)
		if (inner > 0) ctx.arc(x, y, inner, p.TWO_PI, 0, true)
		ctx.fill()
	}

	const rgba = (col: Rgb, alpha: number): string =>
		`rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "thepaper_motion",
	})
}

new p5(sketch)
