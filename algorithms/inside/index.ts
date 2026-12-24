import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

// Time spent splitting rectangles per frame, in milliseconds
const FRAME_BUDGET = 50
// Border size, in the 960 x 960 drawing space
const BB = 8

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let rects: Rect[] = []
	let step = 0
	let divisions = 0
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.canvas.dataset.done = "false"
		p.background(255)
		// Drawn in a 960 x 960 space, scaled to the canvas
		unit = p.min(p.width, p.height) / 960
		rects = [{ x: 0, y: 0, w: p.width / unit, h: p.height / unit }]
		divisions = p.floor(p.random(50000))
		step = 0
		p.loop()
	}

	p.draw = (): void => {
		if (rects.length === 0) return
		const start = performance.now()
		p.push()
		p.scale(unit)
		while (step < divisions && performance.now() - start < FRAME_BUDGET) {
			divide()
			step++
		}
		p.pop()
		if (step >= divisions) {
			ctx.canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	const divide = (): void => {
		const ind = p.floor(p.random(rects.length))
		const r = rects[ind]
		const sw = p.floor(p.random(1, r.w / BB - 1))
		const sh = p.floor(p.random(1, r.h / BB - 1))
		if (r.w < BB * 2 || r.h < BB * 2) return

		const bw = BB * 2 ** p.floor(p.random(p.random(2, 3)))
		const bh = bw
		if (p.random(1) < 0.3 * p.random(p.random(10))) {
			const w1 = sw * BB
			const w2 = r.w - w1
			const h1 = sh * BB
			const h2 = r.h - h1
			rects.push({ x: r.x + bw, y: r.y + bh, w: w1 - bw, h: h1 - bh })
			rects.push({ x: r.x + w1, y: r.y + bh, w: w2 - bw, h: h1 - bh })
			rects.push({ x: r.x + w1, y: r.y + h1, w: w2 - bw, h: h2 - bh })
			rects.push({ x: r.x + bw, y: r.y + h1, w: w1 - bw, h: h2 - bh })
		} else {
			rects.push({ x: r.x + bw, y: r.y + bh, w: r.w - bw * 2, h: r.h - bh * 2 })
		}

		shadow(r.x, r.y, r.w, r.h, BB - 2)
		rcol()
		rcol()
		rects.splice(ind, 1)
	}

	// Speckled frame: points pulled toward the rectangle's edges
	const shadow = (
		x: number,
		y: number,
		w: number,
		h: number,
		b: number,
	): void => {
		const c = p.color(rcol())
		ctx.fillStyle = `rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${(150 * p.random(0.7, 1)) / 255})`
		const count = w * h
		for (let i = 0; i < count; i++) {
			let xx = x + p.random(-b, w + b)
			let yy = y + p.random(-b, h + b)
			if (yy > y && yy < y + h)
				xx -= (xx % b) * p.random(1) * p.random(0.2, 1) * p.random(1)
			if (xx > x && xx < x + w)
				yy -= (yy % b) * p.random(1) * p.random(0.2, 1) * p.random(1)
			ctx.fillRect(xx - 0.5, yy - 0.5, 1, 1)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "inside",
	})
}

new p5(sketch)
