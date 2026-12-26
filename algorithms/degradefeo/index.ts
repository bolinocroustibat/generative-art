import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 400
const BASE_W = 600
const BASE_H = 400
const STEPS_PER_FRAME = 500

type RGB = [number, number, number]

type Coso = { x: number; y: number; t: number; val: number; inc: number }

const hex = (value: string): RGB => [
	Number.parseInt(value.slice(1, 3), 16),
	Number.parseInt(value.slice(3, 5), 16),
	Number.parseInt(value.slice(5, 7), 16),
]

const lerp = (a: RGB, b: RGB, t: number): RGB => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
]

// Five scanners sweep the canvas column by column, painting 4 px squares that flicker
// between a green and a red gradient as a value accelerates and wraps around.
const sketch = (p: p5) => {
	let seed: number
	let cositos: Coso[] = []
	let unit = 1
	let w = BASE_W
	let h = BASE_H
	let ctx: CanvasRenderingContext2D
	// Gradient corners, from the palette's eight colors: the first gradient across (G1W) and
	// down (G1H), then the second one
	let G1W: [RGB, RGB]
	let G1H: [RGB, RGB]
	let G2W: [RGB, RGB]
	let G2H: [RGB, RGB]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		const colors = await getColorPalette()
		const corner = (i: number): RGB => hex(colors[i % colors.length])
		G1W = [corner(0), corner(1)]
		G1H = [corner(2), corner(3)]
		G2W = [corner(4), corner(5)]
		G2H = [corner(6), corner(7)]
		generate()
	}

	const newCoso = (): Coso => ({
		x: 0,
		y: 0,
		val: p.random(256),
		inc: p.random(0.1, 0.2),
		t: p.floor(p.random(1, 5)),
	})

	const generate = (): void => {
		p.randomSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit
		cositos = []
		for (let i = 0; i < 5; i++) cositos.push(newCoso())
		p.background(128)
		p.loop()
	}

	const act = (c: Coso): void => {
		c.y++
		c.val += c.inc
		c.inc *= 1.08
		if (c.val >= 256) {
			c.val = p.random(256)
			c.inc = p.random(0.1, 0.2)
		}
		if (c.y > h) {
			c.y = 0
			c.x += c.t
			c.t = p.floor(p.random(1, 5))
		}
		const mx = c.x / w
		const my = (c.y / h) * 0.8
		const col1 = lerp(lerp(G1W[0], G1W[1], mx), lerp(G1H[0], G1H[1], my), 0.5)
		const col2 = lerp(lerp(G2W[0], G2W[1], mx), lerp(G2H[0], G2H[1], my), 0.5)
		const [r, g, b] = lerp(col1, col2, c.val / 256)
		ctx.fillStyle = `rgb(${r | 0}, ${g | 0}, ${b | 0})`
		ctx.fillRect(c.x, c.y, 4, 4)
	}

	p.draw = (): void => {
		p.push()
		p.scale(unit)
		for (let j = 0; j < STEPS_PER_FRAME; j++) {
			for (const c of cositos) act(c)
		}
		p.pop()
		// Every scanner has left the canvas
		if (cositos.every((c) => c.x > w)) p.noLoop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "degradefeo",
	})
}

new p5(sketch)
