import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Spirals in split cards. The canvas, inside a margin, is split again and again into two to
// four strips; each card holds a spiral. Most are pursuit spirals: every corner of the card
// moves a little toward the next one, and the nested quads, filled in color bands and
// outlined in ink, whirl into the middle. The others are regular polygons that grow and turn
// a little each step, faint lines spiralling out past the card's edges.

type Card = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const css = (c: Rgb, a = 1): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`

	const pursuit = (card: Card, pool: Rgb[], ink: Rgb, unit: number): void => {
		let pts: Array<[number, number]> = [
			[card.x, card.y],
			[card.x + card.w, card.y],
			[card.x + card.w, card.y + card.h],
			[card.x, card.y + card.h],
		]
		// Turning one way or the other: walk the corners backwards
		if (p.random(1) < 0.5) pts.reverse()
		const step = p.random(0.03, 0.12)
		const band = p.floor(p.random(2, 9))
		const palette = p.shuffle([...pool]).slice(0, p.floor(p.random(2, 4)))
		const outline = p.random(1) < 0.8
		context.lineWidth = unit * p.random(0.5, 1)
		context.strokeStyle = css(ink, p.random(0.4, 0.9))
		for (let i = 0; i < 400; i++) {
			const c = palette[Math.floor(i / band) % palette.length]
			context.fillStyle = css(c)
			context.beginPath()
			context.moveTo(pts[0][0], pts[0][1])
			for (let k = 1; k < 4; k++) context.lineTo(pts[k][0], pts[k][1])
			context.closePath()
			context.fill()
			if (outline) context.stroke()
			const next = pts.map((a, k): [number, number] => {
				const b = pts[(k + 1) % 4]
				return [a[0] + (b[0] - a[0]) * step, a[1] + (b[1] - a[1]) * step]
			})
			pts = next
			const size = Math.hypot(pts[0][0] - pts[2][0], pts[0][1] - pts[2][1])
			if (size < unit * 1.5) break
		}
	}

	const polygons = (card: Card, pool: Rgb[], ink: Rgb, unit: number): void => {
		context.fillStyle = css(p.random(pool))
		context.fillRect(card.x, card.y, card.w, card.h)
		context.save()
		context.beginPath()
		context.rect(card.x, card.y, card.w, card.h)
		context.clip()
		const sides = p.floor(p.random(3, 9))
		const turn = p.random(0.004, 0.06) * (p.random(1) < 0.5 ? -1 : 1)
		const cx = card.x + card.w / 2
		const cy = card.y + card.h / 2
		const diag = Math.hypot(card.w, card.h)
		const grow = p.random(0.6, 1.6) * unit
		context.strokeStyle = css(ink, p.random(0.12, 0.25))
		context.lineWidth = unit * 0.6
		let ang = p.random(p.TWO_PI)
		for (let r = grow; r < diag * 0.6; r += grow) {
			context.beginPath()
			for (let k = 0; k <= sides; k++) {
				const a = ang + (k / sides) * p.TWO_PI
				const x = cx + Math.cos(a) * r
				const y = cy + Math.sin(a) * r
				if (k === 0) context.moveTo(x, y)
				else context.lineTo(x, y)
			}
			context.stroke()
			ang += turn
		}
		context.restore()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.height / 960
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const ink = sorted[0]
		const paper = sorted[sorted.length - 1]
		const pool = sorted.slice(1)
		if (pool.length < 2) pool.push(paper)
		context.fillStyle = css(paper)
		context.fillRect(0, 0, p.width, p.height)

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
		for (const c of cards) {
			const inner = {
				x: c.x + gap / 2,
				y: c.y + gap / 2,
				w: c.w - gap,
				h: c.h - gap,
			}
			if (p.random(1) < share) pursuit(inner, pool, ink, unit)
			else polygons(inner, pool, ink, unit)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_spiralquads",
	})
}

new p5(sketch)
