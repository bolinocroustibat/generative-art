import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Depth of each tree's recursion
const TOTAL_ITE = 8
const BACKGROUND = "#FCB466"

const sketch = (p: p5) => {
	let seed: number
	// The original computes palette colors for the branches, then strokes them in black
	let colors: string[] = []
	// Processing sketch was 960 px tall
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(BACKGROUND)
		unit = p.height / 960

		// Parameters of an unused deformation in the original, drawn to keep the random sequence
		p.random(1000)
		p.random(0.002, 0.01)
		p.random(1000)
		p.random(0.002, 0.01)

		// 120 trees on a 960 x 960 canvas, same density on any aspect ratio
		const cc = p.round((120 * p.width) / p.height)
		for (let i = 0; i < cc; i++) {
			const val = i / cc
			const cx = p.random(p.width)
			const cy = p.lerp(-p.height * 0.1, p.height * 1.3, val ** 1.2)
			const s = (200 - 60 * (1 - val)) * unit * p.random(0.6, 1)
			arbol(cx, cy, s)
		}
	}

	const arbol = (x: number, y: number, size: number): void => {
		const a = p.PI * 1.5
		const s = size / 2
		const det = 0.002 / unit
		const c = p.noise(x * det, y * det) * colors.length
		const ms = p.noise(x * det + 400, y * det + 40)
		const ea = p.random(0.4, 0.6)
		rama(x, y, a, ea, s * ms, c, TOTAL_ITE)
	}

	const rama = (
		x: number,
		y: number,
		a: number,
		ea: number,
		size: number,
		c: number,
		iteration: number,
	): void => {
		const nx = x + p.cos(a) * size
		const ny = y + p.sin(a) * size
		const str = size * 0.01
		const v = p.map(iteration, 0, TOTAL_ITE, 0, 1)
		p.stroke(0)
		p.strokeWeight(8 * str)
		p.line(x, y, nx, ny)
		const s = size * p.random(p.random(0.6, 0.8), 0.95)
		const ite = iteration - 1
		const errAng = p.lerp(ea * 0.3, ea, v)
		if (ite === 0) {
			p.fill(BACKGROUND)
			p.noStroke()
			p.ellipse(nx, ny, 12 * str, 12 * str)
		}
		if (ite > 0) {
			if (p.random(1) < 0.7) {
				rama(
					nx,
					ny,
					a - p.random(errAng * 0.5, errAng),
					ea,
					s,
					c + p.random(0.2),
					ite,
				)
			}
			if (p.random(1) < 0.7) {
				rama(
					nx,
					ny,
					a + p.random(errAng * 0.5, errAng),
					ea,
					s,
					c + p.random(0.2),
					ite,
				)
			}
			if (p.random(1) < 0.4) {
				rama(
					nx,
					ny,
					a + p.random(errAng * -0.2, errAng * 0.2),
					ea,
					s,
					c + p.random(0.2),
					ite,
				)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "arbolito4",
	})
}

new p5(sketch)
