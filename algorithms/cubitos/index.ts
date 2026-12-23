import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The original adds 100000 translucent black points per frame, forever, seen through a
// PeasyCam 400 px away from the origin. Here the points are projected by hand into a
// buffer for FRAMES frames, then the image is final. Mouse orbiting is dropped.
const POINTS_PER_FRAME = 100000
const FRAMES = 20
const POINT_ALPHA = 60 / 255
const CAMERA_DISTANCE = 400
// Processing's default gray background
const BACKGROUND = 204

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D
	let buffer = new Float32Array(0)
	let image: ImageData
	let frame = 0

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
		const bufferWidth = ctx.canvas.width
		const bufferHeight = ctx.canvas.height
		buffer = new Float32Array(bufferWidth * bufferHeight).fill(BACKGROUND)
		image = ctx.createImageData(bufferWidth, bufferHeight)
		frame = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (frame >= FRAMES) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const bufferWidth = ctx.canvas.width
		const bufferHeight = ctx.canvas.height
		const density = bufferHeight / p.height
		// Point size: 1 px at pixel density 2 in the original
		const dot = Math.max(1, Math.round(density))
		// Default perspective: 60 degree field of view
		const focal = (p.height / 2 / Math.tan(Math.PI / 6)) * density
		const halfWidth = bufferWidth / 2
		const halfHeight = bufferHeight / 2
		const keep = 1 - POINT_ALPHA

		for (let i = 0; i < POINTS_PER_FRAME; i++) {
			let x = p.random(200) * p.random(1) - 100
			let y = p.random(200) * p.random(1) - 100
			let z = p.random(200) * p.random(1) - 100
			x -= (x % 40) * 0.5
			y -= (y % 40) * 0.5
			z -= (z % 40) * 0.5
			const scale = focal / (CAMERA_DISTANCE - z)
			const px = Math.round(halfWidth + x * scale - dot / 2)
			const py = Math.round(halfHeight + y * scale - dot / 2)
			for (let dy = 0; dy < dot; dy++) {
				const row = py + dy
				if (row < 0 || row >= bufferHeight) continue
				for (let dx = 0; dx < dot; dx++) {
					const column = px + dx
					if (column < 0 || column >= bufferWidth) continue
					buffer[row * bufferWidth + column] *= keep
				}
			}
		}

		const data = image.data
		for (let i = 0; i < buffer.length; i++) {
			const value = buffer[i]
			data[i * 4] = value
			data[i * 4 + 1] = value
			data[i * 4 + 2] = value
			data[i * 4 + 3] = 255
		}
		ctx.putImageData(image, 0, 0)
		frame++
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cubitos",
	})
}

new p5(sketch)
