import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let start = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		generate()
	}

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = value % n
		const c1 = p.color(colors[p.floor(v) % n])
		const c2 = p.color(colors[p.floor(v + 1) % n])
		return p.lerpColor(c1, c2, v % 1)
	}

	const generate = (): void => {
		seed = p.floor(p.random(999999))
		p.background(getColor(p.random(colors.length)))
		start = p.millis()
	}

	// Translucent dots slide along the rows and columns of a grid, pulse and shift color,
	// never clearing the canvas, so their tracks build up into soft gradients
	p.draw = (): void => {
		const time = (p.millis() - start) / 1000
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		const cc = p.floor(p.random(1200))
		const div = p.floor(p.random(4, 80))
		// Grid cells keep the original's size; the grid covers the whole canvas
		const ss = (DESIGN_SIZE * unit) / div
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)
		p.noStroke()
		for (let i = 0; i < cc; i++) {
			let x = p.floor(p.random(cols + 1)) * ss
			let y = p.floor(p.random(rows + 1)) * ss
			const dd =
				time * p.random(0.1, 1) * 60 * unit * (p.floor(p.random(2)) * 2 - 1)

			// Wrap around the canvas, with the original's quirky formula for negative values
			if (p.random(1) > 0.5) {
				x += dd
				if (x < -ss) x = p.width * ss * 2 - (p.abs(x) % (p.width + ss))
				if (x > p.width + ss) x = (x % (p.width + ss)) - ss
			} else {
				y += dd
				if (y < -ss) y = p.height * ss * 2 - (p.abs(y) % (p.height + ss))
				if (y > p.height + ss) y = (y % (p.height + ss)) - ss
			}
			const s = ss * p.random(1) * (1 - p.cos(time * p.random(1)) * p.random(1))
			let c = p.random(colors.length) + time * p.random(-1, 1)
			if (c < 0) c = p.abs(c)
			const color = getColor(c)
			color.setAlpha(p.random(20, 90))
			p.fill(color)
			p.ellipse(x, y, s, s)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: generate,
		algorithmName: "walking_gradient",
	})
}

new p5(sketch)
