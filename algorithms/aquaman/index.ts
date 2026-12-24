import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Number of noise-driven trails
const TRAILS = 200
// Dots per trail
const STEPS = 1000
// Time spent drawing trails per frame, in milliseconds
const FRAME_BUDGET = 50

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let cursor = TRAILS
	// Sizes and speeds are given in a 960 px space, scaled to the canvas
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const toRgb = (hex: string): Rgb => {
		const c = p.color(hex)
		return [p.red(c), p.green(c), p.blue(c)]
	}

	// Picks 3 to 5 random colors of the palette, repeats allowed
	const randPalette = (): void => {
		const count = p.floor(p.random(3, 6))
		palette = []
		for (let i = 0; i < count; i++) {
			palette.push(toRgb(colors[p.floor(p.random(colors.length))]))
		}
	}

	const getColor = (value: number): Rgb => {
		const n = palette.length
		const v = Math.abs(value) % n
		const c1 = palette[Math.floor(v) % n]
		const c2 = palette[Math.floor(v + 1) % n]
		const t = (v % 1) ** 0.9
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const trail = (): void => {
		let x = p.random(p.width)
		let y = p.random(p.height)
		const grid = 10 * unit
		x -= x % grid
		y -= y % grid

		const ic = p.random(palette.length)
		const dc = p.random(0.01)
		const desAng = p.random(1000)
		const detAng = p.random(0.01) / unit
		const desVel = p.random(1000)
		const detVel = p.random(0.0001) / unit
		const maxSize = p.random(50) * p.random(8) * unit
		const maxVel = p.random(10, 20) * unit

		for (let k = 0; k < STEPS; k++) {
			const tt = k / (STEPS - 1)
			const ang =
				simplexNoise(desAng + x * detAng, desAng + y * detAng) * p.TWO_PI
			const vel =
				simplexNoise(desVel + x * detVel, desVel + y * detVel) * maxVel
			x += Math.cos(ang) * vel
			y += Math.sin(ang) * vel

			const s = Math.sin(tt * Math.PI) ** 4 * maxSize
			if (s <= 0) continue
			const [r, g, b] = getColor(ic + dc * k)
			ctx.fillStyle = `rgba(${r},${g},${b},${250 / 255})`
			ctx.beginPath()
			ctx.ellipse(x, y, s * 0.5, s * 0.5, 0, 0, p.TWO_PI)
			ctx.fill()
		}
	}

	p.draw = (): void => {
		if (cursor >= TRAILS) return
		const start = performance.now()
		while (cursor < TRAILS && performance.now() - start < FRAME_BUDGET) {
			trail()
			cursor++
		}
		if (cursor >= TRAILS) {
			ctx.canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / 960

		randPalette()
		p.background(250)
		p.noStroke()

		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "aquaman",
	})
}

new p5(sketch)
