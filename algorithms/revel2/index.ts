import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }
type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rgba = (c: Rgb, alpha: number): string =>
		`rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha / 255})`

	const rcol = (): Rgb => {
		const c = getRandomColor(p, colors)
		return [p.red(c), p.green(c), p.blue(c)]
	}

	const generate = (): void => {
		p.randomSeed(seed)

		// The original never splits the canvas (sub = 0): a single room fills it
		const rooms: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]

		const background = rcol()
		p.background(background[0], background[1], background[2])

		for (const r of rooms) room(r.x, r.y, r.w, r.h)
	}

	const room = (x: number, y: number, w: number, h: number): void => {
		const cw = p.floor(p.random(8, 30))
		const ch = p.floor(p.random(16, 50))
		const ww = w / cw
		// The original divides the width here too, so rows only cover part of tall rooms
		const hh = w / ch

		// Column offsets are drawn but unused in the original; kept for its random sequence
		for (let i = 1; i < cw; i++) p.random(-0.4, 0.4)

		const rects: Rect[] = []
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				if ((i + j) % 2 === 1) continue
				rects.push({ x: i * ww, y: j * hh, w: ww, h: hh })
			}
		}
		shuffle(rects)

		rcol()
		const ball = rcol()
		const tile = rcol()

		for (const r of rects) {
			if (p.random(1) < 0.2) {
				const xx = x + p.random(w)
				const yy = y + p.random(h)
				const ss = p.min(w, h) * p.random(0.3) * p.random(1)
				arc2(xx, yy, ss, ss * 2.2, [0, 0, 0], 20, 0)
				p.stroke(0, 10)
				p.fill(ball[0], ball[1], ball[2])
				p.ellipse(xx, yy, ss, ss)
				arc2(xx + ss * 0.2, yy - ss * 0.2, 0, ss * 0.4, [255, 255, 255], 10, 0)
				arc2(xx + ss * 0.2, yy - ss * 0.2, 0, ss * 0.2, [255, 255, 255], 10, 0)
			}
			const rx = x + r.x
			const ry = y + r.y
			p.stroke(0, 10)
			p.fill(tile[0], tile[1], tile[2])
			p.rect(rx, ry, r.w, r.h)
			const gradient = ctx.createLinearGradient(0, ry, 0, ry + r.h)
			gradient.addColorStop(0, rgba([0, 0, 0], 0))
			gradient.addColorStop(1, rgba([0, 0, 0], 30))
			ctx.save()
			ctx.fillStyle = gradient
			ctx.strokeStyle = "rgba(0, 0, 0, 0.04)"
			ctx.beginPath()
			ctx.rect(rx, ry, r.w, r.h)
			ctx.fill()
			ctx.stroke()
			ctx.restore()
		}
	}

	// Ring whose alpha fades from the inner to the outer radius
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r2 <= 0) return
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, alp1))
		gradient.addColorStop(1, rgba(col, alp2))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, 0, p.TAU)
		if (r1 > 0) ctx.arc(x, y, r1, p.TAU, 0, true)
		ctx.fill()
		ctx.restore()
	}

	const shuffle = <T>(array: T[]): void => {
		for (let i = array.length; i > 1; i--) {
			const j = p.floor(p.random(i))
			const tmp = array[j]
			array[j] = array[i - 1]
			array[i - 1] = tmp
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "revel2",
	})
}

new p5(sketch)
