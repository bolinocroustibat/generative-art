import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }
type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		generate()
	}

	// The original ignores its palette and uses three fixed colors
	const BACKGROUND: Rgb = [0xf8, 0xc4, 0x3d]
	const BALL: Rgb = [0x48, 0x86, 0xb6]
	const TILE: Rgb = [0xf3, 0x50, 0x76]

	const rgba = (c: Rgb, alpha: number): string =>
		`rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha / 255})`

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(BACKGROUND[0], BACKGROUND[1], BACKGROUND[2])

		const cw = p.floor(p.random(8, 30))
		const ch = p.floor(p.random(16, 50))
		const ww = p.width / cw
		const hh = p.height / ch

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

		for (const r of rects) {
			if (p.random(1) < 0.2) {
				const x = p.random(p.width)
				const y = p.random(p.height)
				const s = p.width * p.random(0.3) * p.random(1)
				arc2(x, y, s, s * 2.2, [0, 0, 0], 20, 0)
				p.stroke(0, 10)
				p.fill(BALL[0], BALL[1], BALL[2])
				p.ellipse(x, y, s, s)
				arc2(x + s * 0.2, y - s * 0.2, 0, s * 0.4, [255, 255, 255], 10, 0)
				arc2(x + s * 0.2, y - s * 0.2, 0, s * 0.2, [255, 255, 255], 10, 0)
			}
			p.stroke(0, 10)
			p.fill(TILE[0], TILE[1], TILE[2])
			p.rect(r.x, r.y, r.w, r.h)
			const gradient = ctx.createLinearGradient(0, r.y, 0, r.y + r.h)
			gradient.addColorStop(0, rgba([255, 0, 0], 0))
			gradient.addColorStop(1, rgba([255, 0, 0], 30))
			ctx.save()
			ctx.fillStyle = gradient
			ctx.strokeStyle = "rgba(0, 0, 0, 0.04)"
			ctx.beginPath()
			ctx.rect(r.x, r.y, r.w, r.h)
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
		algorithmName: "revel",
	})
}

new p5(sketch)
