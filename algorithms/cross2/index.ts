import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import kevinUrl from "./kevin.png?url"

// Time spent drawing crosses per frame, in milliseconds
const FRAME_BUDGET = 30

// A hundred thousand white crosses on grey; over the dark areas of a portrait they are
// larger and thinner, so the face shows through the texture
const sketch = (p: p5) => {
	let seed: number
	let img: p5.Image
	let ctx: CanvasRenderingContext2D
	let total = 0
	let cursor = 0
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		img = await p.loadImage(kevinUrl)
		img.loadPixels()
		seed = p.floor(p.random(999999))
		generate()
	}

	// Processing brightness(): the largest RGB channel; the portrait covers the canvas
	const brightnessAt = (x: number, y: number): number => {
		const scale = p.max(p.width / img.width, p.height / img.height)
		const ix = p.constrain(
			p.floor((x - p.width / 2) / scale + img.width / 2),
			0,
			img.width - 1,
		)
		const iy = p.constrain(
			p.floor((y - p.height / 2) / scale + img.height / 2),
			0,
			img.height - 1,
		)
		const d = img.pixelDensity()
		const i = 4 * (iy * d * img.width * d + ix * d)
		return p.max(img.pixels[i], img.pixels[i + 1], img.pixels[i + 2])
	}

	const cross = (
		x: number,
		y: number,
		size: number,
		g: number,
		a: number,
	): void => {
		const s = size * 0.5
		const da = p.TWO_PI / 4
		const dd = s * g
		const diag = p.dist(dd, 0, 0, dd)
		p.beginShape()
		for (let i = 0; i < 4; i++) {
			const aa = a + da * i
			const xx = x + p.cos(aa) * s
			const yy = y + p.sin(aa) * s
			const dx = p.cos(aa + p.HALF_PI) * dd
			const dy = p.sin(aa + p.HALF_PI) * dd
			p.vertex(xx - dx, yy - dy)
			p.vertex(xx + dx, yy + dy)
			p.vertex(x + p.cos(aa + da / 2) * diag, y + p.sin(aa + da / 2) * diag)
		}
		p.endShape(p.CLOSE)
	}

	p.draw = (): void => {
		if (cursor >= total) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const diag = p.dist(0, p.height, p.width, 0)
		const start = performance.now()
		while (cursor < total && performance.now() - start < FRAME_BUDGET) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const b = brightnessAt(x, y) < 150
			const s = p.random(5, 18) * (b ? 1.4 : 1) * unit
			const a = p.random(p.TWO_PI)
			let gro = b ? 0.1 : 0.3
			gro *= p.map(
				p.dist(x, y, p.width / 2, p.height / 2),
				0,
				diag / 2,
				0.3,
				0.9,
			)
			cross(x, y, s, gro, a)
			cursor++
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / 960
		// Processing defaults: grey background, white fill, thin black stroke
		p.background(204)
		p.fill(255)
		p.stroke(0)
		p.strokeWeight(1)
		// Same density as 100000 crosses on 960 x 960
		total = p.round((100000 * p.width * p.height) / (960 * 960 * unit * unit))
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cross2",
	})
}

new p5(sketch)
