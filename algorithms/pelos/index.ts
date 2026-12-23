import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

// Time spent on hairs per frame, in milliseconds
const FRAME_BUDGET = 40

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D
	let rects: Rect[] = []
	let unit = 1
	let current = -1
	let remaining = 0
	let des = 0
	let det1 = 0
	let det2 = 0
	let d = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		generate()
	}

	// Each cell is a white card covered with short noise-oriented hairs, drawn over several frames
	p.draw = (): void => {
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (remaining <= 0 && !nextRect()) {
				ctx.canvas.dataset.done = "true"
				p.noLoop()
				return
			}
			const r = rects[current]
			const w = p.ceil(r.w)
			const h = p.ceil(r.h)
			ctx.save()
			ctx.beginPath()
			ctx.rect(r.x, r.y, w, h)
			ctx.clip()
			ctx.strokeStyle = `rgba(0, 0, 0, ${70 / 255})`
			ctx.lineWidth = 1
			const batch = Math.min(remaining, 2000)
			for (let i = 0; i < batch; i++) {
				const xx = p.random(-d, w + d)
				const yy = p.random(-d, h + d)
				const ang = p.noise(des + xx * det1, des + yy * det1) * p.TWO_PI
				const dis = p.noise(des + xx * det2, des + yy * det2) * d
				ctx.beginPath()
				ctx.moveTo(r.x + xx, r.y + yy)
				ctx.lineTo(
					r.x + xx + Math.cos(ang) * dis,
					r.y + yy + Math.sin(ang) * dis,
				)
				ctx.stroke()
			}
			ctx.restore()
			remaining -= batch
		}
	}

	const nextRect = (): boolean => {
		current++
		if (current >= rects.length) return false
		const r = rects[current]
		const w = p.ceil(r.w)
		const h = p.ceil(r.h)
		p.noStroke()
		p.fill(255)
		p.rect(r.x, r.y, w, h)
		p.random(2)
		des = p.random(1000)
		det1 = (p.random(0.02) * p.random(1)) / unit
		det2 = (p.random(0.02) * p.random(1)) / unit
		d = p.random(14, 20) * unit
		remaining = p.floor((w * h * p.random(0.7, 1.2)) / (unit * unit))
		return true
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)

		// The original is 960 x 960: margins, hair length and density follow the short side
		unit = p.min(p.width, p.height) / 960
		rects = []
		const bb = 16 * unit
		rects.push({ x: bb, y: bb, w: p.width - bb * 2, h: p.height - bb * 2 })
		const cc = p.floor(p.random(1000) * p.random(1) * p.random(1))
		for (let i = 0; i < cc; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const sub = p.floor(p.random(2, 5))
			const hor = p.random(1) < 0.5
			const ss = hor ? r.w / sub : r.h / sub
			if (ss > 5 * unit) {
				for (let j = 0; j < sub; j++) {
					rects.push({
						x: hor ? r.x + ss * j : r.x,
						y: hor ? r.y : r.y + ss * j,
						w: hor ? ss : r.w,
						h: hor ? r.h : ss,
					})
				}
				rects.splice(ind, 1)
			}
		}

		current = -1
		remaining = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pelos",
	})
}

new p5(sketch)
