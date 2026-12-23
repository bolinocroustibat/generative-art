import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for per-vertex fill gradients, like Processing's P3D
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const alpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	// The original indexes a 4-color palette modulo 4
	const pcol = (index: number): string => colors[(index % 4) % colors.length]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(230)

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.rectMode(p.CENTER)

		const des = 0.5
		const w = p.width * 0.5
		const h = p.height * 0.5
		rect1(p.width * 0.5, p.height * 0.5, w, h, +des, +des, 8)
		rect1(p.width * 0.0, p.height * 0.5, w, h, -des, +des, 8)
		rect1(p.width * 0.0, p.height * 0.0, w, h, -des, -des, 8)
		rect1(p.width * 0.5, p.height * 0.0, w, h, +des, -des, 8)
		p.pop()
	}

	// Draws a module, then recurses into a half-size copy shifted toward (dx, dy)
	const rect1 = (
		x: number,
		y: number,
		w: number,
		h: number,
		dx: number,
		dy: number,
		ite: number,
	): void => {
		p.noStroke()
		modulo(x, y, w, h)

		if (ite <= 0) return

		const mw = w * 0.5
		const mh = h * 0.5
		rect1(x + mw * (dx + 0.5), y + mh * (dy + 0.5), mw, mh, dx, dy, ite - 1)
	}

	const modulo = (x: number, y: number, w: number, h: number): void => {
		w *= 0.5
		h *= 0.5
		x += w * 0.5
		y += h * 0.5
		const c1 = 1
		const c2 = 0
		const c3 = 3
		const c4 = 2

		let des = 0
		if (x < p.width * 0.5 && y < p.height * 0.5) des = 0
		if (x > p.width * 0.5 && y < p.height * 0.5) des = 2
		if (x > p.width * 0.5 && y > p.height * 0.5) des = 4
		if (x < p.width * 0.5 && y > p.height * 0.5) des = 6

		p.fill(pcol(c1 + des))
		p.rect(x, y, w, h)
		shadow(x, y, w, h, rcol())
		p.fill(pcol(c2 + des))
		p.rect(x + w, y, w, h)
		shadow(x + w, y, w, h, rcol())
		p.fill(pcol(c3 + des))
		p.rect(x + w, y + h, w, h)
		shadow(x + w, y + h, w, h, rcol())
		p.fill(pcol(c4 + des))
		p.rect(x, y + h, w, h)
		shadow(x, y + h, w, h, rcol())

		p.fill(pcol(des / 2 + 1))
		p.ellipse(x + w * 0.5, y + h * 0.5, w, h, 96)
	}

	// Centered rectangle fading from the top edge, or the left edge, to transparent
	const shadow = (
		x: number,
		y: number,
		w: number,
		h: number,
		col: p5.Color,
	): void => {
		x -= w * 0.5
		y -= h * 0.5
		const des = p.random(1) < 0.5
		const solid = alpha(col, 180)
		const clear = alpha(col, 0)
		p.beginShape()
		p.fill(solid)
		p.vertex(x, y)
		p.fill(des ? clear : solid)
		p.vertex(x + w, y)
		p.fill(clear)
		p.vertex(x + w, y + h)
		p.fill(des ? solid : clear)
		p.vertex(x, y + h)
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mosaic03",
	})
}

new p5(sketch)
