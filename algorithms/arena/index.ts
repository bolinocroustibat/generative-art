import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Millions of faint gray points added on top of each other, displaced twice by noise
// flow fields and pulled toward the center. Points are accumulated in a light buffer.
// Drawn in a space 960 units tall, scaled to the canvas.

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 60
const BACKGROUND = 8

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let vw = 960
	const vh = 960
	let total = 0
	let cursor = 0
	let light: Float32Array = new Float32Array(0)
	let image: ImageData
	let devW = 0
	let devH = 0
	let scale = 2
	let detWei = 0
	let detAng = 0
	let detDes = 0
	let detAng2 = 0
	let detDes2 = 0

	p.setup = async (): Promise<void> => {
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
		p.noiseDetail(4)
		unit = p.height / vh
		vw = p.width / unit
		devW = ctx.canvas.width
		devH = ctx.canvas.height
		scale = devH / vh
		light = new Float32Array(devW * devH)
		image = ctx.createImageData(devW, devH)
		p.random(0.004)
		detWei = p.random(0.01)
		detAng = p.random(0.001)
		detDes = p.random(0.02)
		detAng2 = p.random(0.001)
		detDes2 = p.random(0.01)
		total = p.round((180000 * 40 * vw) / 960)
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (cursor >= total) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (cursor < total && performance.now() - start < FRAME_BUDGET) {
			for (let n = 0; n < 2000 && cursor < total; n++, cursor++) plot()
		}
		present()
	}

	const plot = (): void => {
		const bb = 20
		const vx = p.random(1)
		const vy = p.random(1)
		let x = p.lerp(bb, vw - bb, vx)
		let y = p.lerp(bb, vh - bb, vy)
		const ox = x
		const oy = y
		let ang = p.noise(x * detAng, y * detAng) * p.TAU * 3
		let des =
			p.constrain((p.noise(x * detDes, y * detDes) - 0.6) * 4, 0, 1) * 40
		x += Math.cos(ang) * des
		y += Math.sin(ang) * des
		ang = p.noise(x * detAng2, y * detAng2) * p.TAU * 3
		des = p.constrain((p.noise(x * detDes2, y * detDes2) - 0.2) * 3, 0, 1) * 160
		x += Math.cos(ang) * des
		y += Math.sin(ang) * des
		const dd = (p.dist(x, y, vw * 0.5, vh * 0.5) * 220) / vw
		const aa = Math.atan2(vh * 0.5 - y, vw * 0.5 - x)
		x += Math.cos(aa) * dd
		y += Math.sin(aa) * dd
		x = p.lerp(x, ox, Math.abs(vx * 2 - 1))
		y = p.lerp(y, oy, Math.abs(vy * 2 - 1))
		p.random(p.random(1))
		const gray = Math.max(0, 255 - ang) * (1 - p.random(0.58, 0.68))
		const alpha = (p.random(180, 240) * 0.5) / 255
		const weight = p.noise(x * detWei, y * detWei) * 1.2 + 0.5
		const value = gray * alpha
		splat(x, y, weight, value)
		if (p.random(1) < 0.02) splat(x, y, weight, value)
	}

	// Adds a round point of the given diameter as a square of the same area
	const splat = (x: number, y: number, weight: number, value: number): void => {
		const d = weight * scale
		const side = Math.max(1, Math.round(d))
		const v = value * Math.min(1, (d * d * 0.785) / (side * side))
		const x0 = Math.round(x * scale - side * 0.5)
		const y0 = Math.round(y * scale - side * 0.5)
		for (let j = 0; j < side; j++) {
			const yy = y0 + j
			if (yy < 0 || yy >= devH) continue
			for (let i = 0; i < side; i++) {
				const xx = x0 + i
				if (xx < 0 || xx >= devW) continue
				light[yy * devW + xx] += v
			}
		}
	}

	const present = (): void => {
		const data = image.data
		for (let i = 0; i < light.length; i++) {
			const v = Math.min(255, BACKGROUND + light[i])
			const k = i * 4
			data[k] = v
			data[k + 1] = v
			data[k + 2] = v
			data[k + 3] = 255
		}
		ctx.putImageData(image, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "arena",
	})
}

new p5(sketch)
