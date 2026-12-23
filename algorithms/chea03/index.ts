import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

type Trail = {
	x1: number
	y1: number
	x2: number
	y2: number
	col1: Rgb
	col2: Rgb
	ang1: number
	ang2: number
	cc: number
	amp1: number
	amp2: number
	alp1: number
	alp2: number
	osc1: number
}

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

// The original is a P3D sketch, but it only draws flat outlines, so it renders on a 2D canvas.
// Its ~100,000 stroked squares and circles are drawn over several frames.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let trails: Trail[] = []
	let trailIndex = 0
	let step = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		palette = colors.map((hex): Rgb => {
			const color = p.color(hex)
			return [p.red(color), p.green(color), p.blue(color)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const background = rcol()
		p.background(background[0], background[1], background[2])

		// The original is 960 px square
		unit = p.min(p.width, p.height) / 960
		const margin = 200 * unit

		// All random values are drawn here, in the original order; p.draw only renders
		trails = []
		for (let i = 0; i < 60; i++) {
			const x1 = p.random(-margin, p.width + margin)
			const y1 = p.random(-margin, p.height + margin)
			const x2 = p.random(-margin, p.width + margin)
			const y2 = p.random(-margin, p.height + margin)
			const col1 = rcol()
			const col2 = rcol()
			const ang1 = p.random(p.TAU * p.random(1, 3))
			const ang2 = p.random(p.TAU * p.random(1, 3))
			const dist = p.dist(x1, y1, x2, y2) / unit
			trails.push({
				x1,
				y1,
				x2,
				y2,
				col1,
				col2,
				ang1,
				ang2,
				cc: p.floor(dist),
				amp1: p.random(400) * unit,
				amp2: p.random(400) * unit,
				alp1: p.random(80) * p.random(1),
				alp2: p.random(80) * p.random(1),
				osc1: p.random(2),
			})
		}
		trailIndex = 0
		step = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (trailIndex >= trails.length) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		ctx.lineWidth = unit
		while (
			trailIndex < trails.length &&
			performance.now() - start < FRAME_BUDGET
		) {
			const trail = trails[trailIndex]
			if (step === 0) {
				ctx.strokeStyle = rgba(trail.col1, 10)
				ctx.beginPath()
				ctx.moveTo(trail.x1, trail.y1)
				ctx.lineTo(trail.x2, trail.y2)
				ctx.stroke()
			}
			const end = Math.min(trail.cc + 1, step + 400)
			drawShapes(trail, step, end)
			step = end
			if (step > trail.cc) {
				trailIndex++
				step = 0
			}
		}
	}

	const drawShapes = (trail: Trail, from: number, to: number): void => {
		const {
			x1,
			y1,
			x2,
			y2,
			col1,
			col2,
			ang1,
			ang2,
			cc,
			amp1,
			amp2,
			alp1,
			alp2,
		} = trail
		for (let j = from; j < to; j++) {
			const v = cc > 0 ? j / cc : 0
			const alpha = p.lerp(alp1, alp2, v)
			if (alpha <= 0) continue
			ctx.strokeStyle = rgba(lerpRgb(col1, col2, v), alpha)
			const cx = p.lerp(x1, x2, v)
			const cy = p.lerp(y1, y2, v)
			const ang = p.lerp(ang1, ang2, v)
			const amp = p.lerp(amp1, amp2, v)
			const cos = Math.cos(ang)
			const sin = Math.sin(ang)
			// Square of side amp centered on (cx, cy), rotated by ang
			const h = amp * 0.5
			ctx.beginPath()
			ctx.moveTo(cx - h * cos + h * sin, cy - h * sin - h * cos)
			ctx.lineTo(cx + h * cos + h * sin, cy + h * sin - h * cos)
			ctx.lineTo(cx + h * cos - h * sin, cy + h * sin + h * cos)
			ctx.lineTo(cx - h * cos - h * sin, cy - h * sin + h * cos)
			ctx.closePath()
			ctx.stroke()
			// Small circle at (amp / 4, amp / 4) in the rotated frame
			const cir = amp * 0.1 * (Math.cos(j * trail.osc1) * 0.5 + 0.5)
			if (cir > 0) {
				const q = amp * 0.25
				ctx.beginPath()
				ctx.arc(
					cx + q * cos - q * sin,
					cy + q * sin + q * cos,
					cir * 0.5,
					0,
					Math.PI * 2,
				)
				ctx.stroke()
			}
		}
	}

	const lerpRgb = (c1: Rgb, c2: Rgb, t: number): Rgb => [
		c1[0] + (c2[0] - c1[0]) * t,
		c1[1] + (c2[1] - c1[1]) * t,
		c1[2] + (c2[2] - c1[2]) * t,
	]

	const rgba = (col: Rgb, alpha: number): string =>
		`rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${p.constrain(alpha, 0, 255) / 255})`

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "chea03",
	})
}

new p5(sketch)
