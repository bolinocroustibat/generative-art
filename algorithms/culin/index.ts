import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
const SPACE = 960
const STEP = 0.5
const FRAME_BUDGET = 40

type Attractor = { x: number; y: number; z: number }

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D
	let points: Attractor[] = []
	let buffer = new Uint8ClampedArray(0)
	let row = 0

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(20)

		// Attractors snapped to a 60 grid, each with a random radius
		points = []
		for (let i = 0; i < 30; i++) {
			let xx = p.random(SPACE)
			let yy = p.random(SPACE)
			xx = xx - (xx % 60) + 30
			yy = yy - (yy % 60) + 30
			points.push({ x: xx, y: yy, z: p.random(600) })
		}
		buffer = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data
		row = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Every half unit of the space becomes a faint dot pulled toward the attractors.
	// Dots are blended straight into a pixel buffer, a few rows per frame.
	p.draw = (): void => {
		if (row >= SPACE / STEP) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const density = p.pixelDensity()
		const k = (p.min(p.width, p.height) / SPACE) * density
		const bw = p.width * density
		const bh = p.height * density
		const ox = (bw - SPACE * k) / 2
		const oy = (bh - SPACE * k) / 2
		const alpha = 10 / 255
		const plot = (x: number, y: number, size: number): void => {
			const x0 = Math.floor(ox + x * k - size / 2)
			const y0 = Math.floor(oy + y * k - size / 2)
			for (let v = y0; v < y0 + size; v++) {
				if (v < 0 || v >= bh) continue
				for (let u = x0; u < x0 + size; u++) {
					if (u < 0 || u >= bw) continue
					const idx = (v * bw + u) * 4
					buffer[idx] += (254 - buffer[idx]) * alpha
					buffer[idx + 1] += (230 - buffer[idx + 1]) * alpha
					buffer[idx + 2] += (220 - buffer[idx + 2]) * alpha
				}
			}
		}

		const start = performance.now()
		while (row < SPACE / STEP && performance.now() - start < FRAME_BUDGET) {
			const j = row * STEP
			for (let i = 0; i < SPACE; i += STEP) {
				let xx = i
				let yy = j
				for (const pt of points) {
					const dis = Math.hypot(xx - pt.x, yy - pt.y)
					if (dis < pt.z) {
						const v = dis / pt.z
						xx = p.lerp(pt.x, xx, p.random(1 - v * 0.3, 1))
						yy = p.lerp(pt.y, yy, p.random(1 - v * 0.3, 1))
					}
				}
				const weight = p.random(2)
				plot(xx, yy, Math.max(1, Math.round(weight * k)))
			}
			row++
		}
		ctx.putImageData(new ImageData(buffer, bw, bh), 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "culin",
	})
}

new p5(sketch)
