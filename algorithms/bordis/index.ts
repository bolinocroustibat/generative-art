import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Walkers drawn per frame
const WALKERS_PER_FRAME = 8

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	// Grid cell, noise settings and walker count of the current image
	let s = 1
	let unit = 1
	let det = 0
	let des = 0
	let detc = 0
	let desc = 0
	let walkers = 0
	let cursor = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// The whole palette spans [0, 1)
	const getColor = (v: number): p5.Color => {
		return getInterpolatedColor(p, colors, (p.abs(v) % 1) * colors.length)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(230)

		// The Processing sketch was 960 x 960
		const span = p.min(p.width, p.height)
		unit = span / 960

		const cc = p.floor(p.random(160, 180) * 1.2)
		s = span / cc

		p.fill(0, 40)
		p.noStroke()
		const cols = p.ceil(p.width / s)
		const rows = p.ceil(p.height / s)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				p.ellipse((i + 0.5) * s, (j + 0.5) * s, s * 0.2, s * 0.2)
			}
		}

		det = (p.random(0.004, 0.012) * 0.7) / unit
		des = p.random(1)

		detc = p.random(0.004, 0.012) / unit
		desc = p.random(1)

		p.random(0.004, 0.012) // detc2, unused in the original
		p.random(1) // desc2, unused in the original

		// Same number of walkers per area as the 960 x 960 original
		walkers = p.round((120 * p.width * p.height) / (span * span))
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Walkers are drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (cursor >= walkers) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		p.strokeWeight(0.7 * unit)
		p.stroke(0, 180)
		const end = p.min(walkers, cursor + WALKERS_PER_FRAME)
		for (; cursor < end; cursor++) walker()
	}

	const walker = (): void => {
		let xx = p.random(p.width)
		let yy = p.random(p.height)
		let ss =
			s * 2 ** p.floor(p.noise(des + xx * det, des + yy * det) ** 1.2 * 8)
		xx -= xx % ss
		yy -= yy % ss
		let rect = p.random(1) < 0.5
		p.random(1) // ic, its color is overwritten in the original
		p.random(0.006) // dc
		for (let j = 0; j < 60; j++) {
			const ax = xx
			const ay = yy

			ss = s * 2 ** p.floor(p.noise(des + xx * det, des + yy * det) * 7)
			if (p.random(1) < 0.1) rect = !rect
			if (rect) {
				xx += Math.trunc(p.random(-2, 2)) * ss
				yy += Math.trunc(p.random(-2, 2)) * ss
			} else {
				const aa = (p.TAU / 6) * p.floor(p.random(6))
				xx += p.cos(aa) * ss
				yy += p.sin(aa) * ss
			}

			if (j > 0 && j < 59) p.line(xx, yy, ax, ay)
			const c = getColor(
				p.noise(des + ax * det, des + ay * det) + p.random(0.1),
			)
			c.setAlpha(240)
			p.fill(c)
			p.ellipse(ax, ay, ss * 0.5, ss * 0.5)
			p.fill(getColor(p.noise(desc + ax * detc, desc + ay * detc)))
			p.ellipse(ax, ay, ss * 0.2, ss * 0.2)
			p.fill(255, 80)
			p.ellipse(ax, ay, ss * 0.02, ss * 0.02)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "bordis",
	})
}

new p5(sketch)
