import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { createTiltProjection } from "../../helpers/tiltProjection.ts"
import colorsUrl from "./colors2.jpg?url"

// Drawn in a 960 x 960 space, scaled to the canvas
const SIZE = 960
const COUNT = 800000
const CHUNK = 100000

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D
	let pixels: Uint8ClampedArray
	let imgW = 1
	let imgH = 1
	let cursor = COUNT
	let project = createTiltProjection(0, 0, SIZE)
	let ix = 0
	let iy = 0
	let fx = 0
	let fy = 0
	let detCol = 0
	let desCol = 0

	const loadColors = async (): Promise<void> => {
		const img = new Image()
		img.src = colorsUrl
		await img.decode()
		imgW = img.width
		imgH = img.height
		const canvas = document.createElement("canvas")
		canvas.width = imgW
		canvas.height = imgH
		const c = canvas.getContext("2d")
		if (!c) return
		c.drawImage(img, 0, 0)
		pixels = c.getImageData(0, 0, imgW, imgH).data
	}

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		await loadColors()
		seed = p.floor(p.random(999999))
		generate()
	}

	// Color picked from the photo along a noise-driven path between two points
	const getColor = (x: number, y: number): string => {
		const noi = p.noise(x * detCol, y * detCol)
		const px = p.constrain(Math.trunc(p.lerp(ix, fx, noi)), 0, imgW - 1)
		const py = p.constrain(Math.trunc(p.lerp(iy, fy, noi)), 0, imgH - 1)
		const i = (py * imgW + px) * 4
		return `rgb(${pixels[i]},${pixels[i + 1]},${pixels[i + 2]})`
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(20)

		const rx = p.random(-0.2, 0.2)
		const ry = p.random(-0.2, 0.2)
		project = createTiltProjection(rx, ry, SIZE)
		do {
			ix = p.random(imgW)
			iy = p.random(imgH)
			fx = p.random(imgW)
			fy = p.random(imgH)
		} while (p.dist(ix, iy, fx, fy) < imgW * 0.5)
		detCol = p.random(0.01)
		desCol = p.random(10000)

		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// A disc of points, a little closer to the eye toward the rim
	p.draw = (): void => {
		if (cursor >= COUNT) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const unit = Math.min(p.width, p.height) / SIZE
		ctx.save()
		ctx.translate(p.width / 2, p.height / 2)
		ctx.scale(unit, unit)
		const end = Math.min(COUNT, cursor + CHUNK)
		for (; cursor < end; cursor++) {
			const a = p.random(p.TWO_PI)
			const d = Math.sqrt(p.random(1)) * SIZE * 0.6 * p.random(0.5, 1)
			const xx = Math.cos(a) * d
			const yy = Math.sin(a) * d
			const add = p.random(1) < 0.1
			const w = p.random(1.2)
			const [sx, sy] = project(xx, yy, d * 0.2)
			ctx.globalCompositeOperation = add ? "lighter" : "source-over"
			ctx.fillStyle = getColor(desCol + xx, desCol + yy)
			ctx.fillRect(sx - w / 2, sy - w / 2, w, w)
		}
		ctx.globalCompositeOperation = "source-over"
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "humus",
	})
}

new p5(sketch)
