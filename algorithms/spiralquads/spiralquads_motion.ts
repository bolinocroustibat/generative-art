import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Moving version of spiralquads: the same split cards. Each pursuit spiral breathes: its nested
// quads slide slowly inward then outward along the spiral, the color bands flowing with them,
// each card on its own phase. The polygon spirals zoom out slowly, new rings rising from the
// middle, by a whole number of rings per loop. At time 0 it is the still's picture; it loops.

// Scale of the nested quads at the far end of a pursuit spiral's swing
const SWING_SCALE = 0.85
// How far the polygon rings move out over a loop, as a share of the card's diagonal
const POLYGON_DRIFT = 0.06

type Card = { x: number; y: number; w: number; h: number }

type Pursuit = {
	kind: "pursuit"
	card: Card
	reverse: boolean
	step: number
	band: number
	palette: Rgb[]
	outline: boolean
	lineWidth: number
	stroke: string
	// Swing of the spiral, in quads, and its phase
	swing: number
	phase: number
}

type Polygons = {
	kind: "polygons"
	card: Card
	fill: string
	sides: number
	turn: number
	grow: number
	stroke: string
	lineWidth: number
	angle: number
	// Rings moved over a loop: positive outward, negative inward
	drift: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let paper: Rgb = [255, 255, 255]
	let unit = 1
	let shapes: Array<Pursuit | Polygons> = []
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const css = (c: Rgb, a = 1): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`

	const pursuit = (card: Card, pool: Rgb[], ink: Rgb): Pursuit => {
		const reverse = p.random(1) < 0.5
		const step = p.random(0.03, 0.12)
		const band = p.floor(p.random(2, 9))
		const palette = p.shuffle([...pool]).slice(0, p.floor(p.random(2, 4)))
		const outline = p.random(1) < 0.8
		const lineWidth = unit * p.random(0.5, 1)
		const stroke = css(ink, p.random(0.4, 0.9))
		return {
			kind: "pursuit",
			card,
			reverse,
			step,
			band,
			palette,
			outline,
			lineWidth,
			stroke,
			swing: 0,
			phase: 0,
		}
	}

	const polygons = (card: Card, pool: Rgb[], ink: Rgb): Polygons => {
		const fill = css(p.random(pool))
		const sides = p.floor(p.random(3, 9))
		const turn = p.random(0.004, 0.06) * (p.random(1) < 0.5 ? -1 : 1)
		const grow = p.random(0.6, 1.6) * unit
		const stroke = css(ink, p.random(0.12, 0.25))
		const angle = p.random(p.TWO_PI)
		return {
			kind: "polygons",
			card,
			fill,
			sides,
			turn,
			grow,
			stroke,
			lineWidth: unit * 0.6,
			angle,
			drift: 0,
		}
	}

	const build = (): void => {
		p.randomSeed(seed)
		unit = p.height / 960
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const ink = sorted[0]
		paper = sorted[sorted.length - 1]
		const pool = sorted.slice(1)
		if (pool.length < 2) pool.push(paper)

		// Strips split into strips, as long as they stay wide enough
		const border = p.random(14, 40) * unit
		let cards: Card[] = [
			{
				x: border,
				y: border,
				w: p.width - border * 2,
				h: p.height - border * 2,
			},
		]
		const splits = p.floor(p.random(8, 60))
		for (let i = 0; i < splits; i++) {
			const index = p.floor(p.random(cards.length))
			const c = cards[index]
			const parts = p.floor(p.random(2, 5))
			const across = c.w > c.h ? p.random(1) < 0.8 : p.random(1) < 0.2
			const size = (across ? c.w : c.h) / parts
			if (size < 40 * unit) continue
			const made: Card[] = []
			for (let k = 0; k < parts; k++) {
				made.push({
					x: across ? c.x + size * k : c.x,
					y: across ? c.y : c.y + size * k,
					w: across ? size : c.w,
					h: across ? c.h : size,
				})
			}
			cards = [...cards.slice(0, index), ...made, ...cards.slice(index + 1)]
		}

		const gap = p.random(3, 10) * unit
		const share = p.random(0.6, 0.95)
		shapes = cards.map((c) => {
			const inner = {
				x: c.x + gap / 2,
				y: c.y + gap / 2,
				w: c.w - gap,
				h: c.h - gap,
			}
			return p.random(1) < share
				? pursuit(inner, pool, ink)
				: polygons(inner, pool, ink)
		})

		// Motion only, after all of the still's random calls
		for (const s of shapes) {
			if (s.kind === "pursuit") {
				// Each pursuit step shrinks the quad by this ratio
				const ratio = Math.hypot(1 - s.step, s.step)
				s.swing = Math.log(SWING_SCALE) / Math.log(ratio) / 2
				s.phase = p.random(p.TWO_PI)
			} else {
				const diag = Math.hypot(s.card.w, s.card.h)
				const rings = Math.max(1, Math.round((diag * POLYGON_DRIFT) / s.grow))
				s.drift = rings * (p.random(1) < 0.5 ? -1 : 1)
			}
		}
		ready = true
	}

	const mod = (a: number, n: number): number => ((a % n) + n) % n

	const pursuitStep = (
		pts: Array<[number, number]>,
		step: number,
	): Array<[number, number]> =>
		pts.map((a, k): [number, number] => {
			const b = pts[(k + 1) % 4]
			return [a[0] + (b[0] - a[0]) * step, a[1] + (b[1] - a[1]) * step]
		})

	// The spiral moved `shift` quads inward: the quad drawn i-th sits shift quads further in, and
	// its color band is the one of quad i - floor(shift), so the bands travel with the quads
	const drawPursuit = (s: Pursuit, shift: number): void => {
		const { card } = s
		const n = Math.floor(shift)
		const frac = shift - n
		let pts: Array<[number, number]> = [
			[card.x, card.y],
			[card.x + card.w, card.y],
			[card.x + card.w, card.y + card.h],
			[card.x, card.y + card.h],
		]
		if (s.reverse) pts.reverse()
		context.lineWidth = s.lineWidth
		context.strokeStyle = s.stroke
		const color = (i: number): string =>
			css(s.palette[mod(Math.floor((i - n) / s.band), s.palette.length)])
		if (frac > 0) {
			// The ring between the card and the first quad belongs to the quad before it
			context.fillStyle = color(-1)
			context.fillRect(card.x, card.y, card.w, card.h)
			if (s.outline) context.strokeRect(card.x, card.y, card.w, card.h)
			pts = pursuitStep(pts, s.step * frac)
		}
		for (let i = 0; i < 400; i++) {
			context.fillStyle = color(i)
			context.beginPath()
			context.moveTo(pts[0][0], pts[0][1])
			for (let k = 1; k < 4; k++) context.lineTo(pts[k][0], pts[k][1])
			context.closePath()
			context.fill()
			if (s.outline) context.stroke()
			pts = pursuitStep(pts, s.step)
			const size = Math.hypot(pts[0][0] - pts[2][0], pts[0][1] - pts[2][1])
			if (size < unit * 1.5) break
		}
	}

	// Rings at radius grow * m for m = 1, 2..., moved out by `offset` rings, each turned to the
	// angle of its new radius: a whole ring of offset gives the same picture, one ring further on
	const drawPolygons = (s: Polygons, offset: number): void => {
		const { card } = s
		context.fillStyle = s.fill
		context.fillRect(card.x, card.y, card.w, card.h)
		context.save()
		context.beginPath()
		context.rect(card.x, card.y, card.w, card.h)
		context.clip()
		const cx = card.x + card.w / 2
		const cy = card.y + card.h / 2
		const diag = Math.hypot(card.w, card.h)
		context.strokeStyle = s.stroke
		context.lineWidth = s.lineWidth
		const first = offset - Math.floor(offset)
		for (let m = first > 0 ? first : 1; s.grow * m < diag * 0.6; m++) {
			const r = s.grow * m
			const ang = s.angle + s.turn * (m - 1)
			context.beginPath()
			for (let k = 0; k <= s.sides; k++) {
				const a = ang + (k / s.sides) * p.TWO_PI
				const x = cx + Math.cos(a) * r
				const y = cy + Math.sin(a) * r
				if (k === 0) context.moveTo(x, y)
				else context.lineTo(x, y)
			}
			context.stroke()
		}
		context.restore()
	}

	p.draw = (): void => {
		if (!ready) return
		const loop = loopPhase(p)
		context.fillStyle = css(paper)
		context.fillRect(0, 0, p.width, p.height)
		for (const s of shapes) {
			if (s.kind === "pursuit") {
				drawPursuit(s, s.swing * (Math.sin(loop + s.phase) - Math.sin(s.phase)))
			} else {
				drawPolygons(s, (s.drift * loop) / p.TWO_PI)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "spiralquads/spiralquads_motion",
	})
}

new p5(sketch)
