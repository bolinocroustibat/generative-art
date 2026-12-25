import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import fractalSource from "./shader.frag?raw"

// Same bound as MAX_COLORS in shader.frag
const MAX_COLORS = 16
// The view the search falls back on: the edge of the set's upper bulbs
const FALLBACK = { x: -0.2, y: -0.9, span: 1.2 }

type View = {
	x: number
	y: number
	span: number
	frequency: number
	amount: number
	iterations: number
	bands: number
}

// A perturbed Mandelbrot set, framed and colored at random: the view is searched until it
// lands on the set's edge, where the escape times vary
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let fractal: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = (await getColorPalette()).slice(0, MAX_COLORS)
		fractal = p.createFilterShader(fractalSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	// Escape time of c, the same iteration as shader.frag
	const escapeTime = (
		cx: number,
		cy: number,
		frequency: number,
		amount: number,
		iterations: number,
	): number => {
		let zx = cx
		let zy = cy
		for (let i = 0; i < iterations; i++) {
			let x = zx * zx - zy * zy + cx
			const y = 2 * zx * zy + cy
			x = x + (Math.cos(x * frequency) - x) * amount
			if (x * x + y * y > 4) return i
			zx = x
			zy = y
		}
		return iterations
	}

	// A view is kept when a coarse grid over it shows enough distinct escape times, little of
	// the set's inside, little of the flat outside, no escape time covering most of it, and
	// escape times spread over at least half a turn of the palette
	const isRich = (view: View): boolean => {
		const grid = 24
		const counts = new Map<number, number>()
		const outside: number[] = []
		let inside = 0
		let flat = 0
		for (let j = 0; j < grid; j++) {
			for (let i = 0; i < grid; i++) {
				const cx = view.x + view.span * ((i + 0.5) / grid - 0.5)
				const cy = view.y + view.span * ((j + 0.5) / grid - 0.5)
				const n = escapeTime(
					cx,
					cy,
					view.frequency,
					view.amount,
					view.iterations,
				)
				counts.set(n, (counts.get(n) ?? 0) + 1)
				if (n >= view.iterations) inside++
				else {
					outside.push(n)
					if (n < 3) flat++
				}
			}
		}
		const total = grid * grid
		const dominant = Math.max(...counts.values())
		outside.sort((a, b) => a - b)
		const low = outside[Math.floor(outside.length * 0.1)] ?? 0
		const high = outside[Math.floor(outside.length * 0.9)] ?? 0
		const turns = ((high - low) / view.iterations) * view.bands
		return (
			turns >= 0.5 &&
			counts.size >= 14 &&
			inside < total * 0.45 &&
			flat < total * 0.5 &&
			dominant < total * 0.3
		)
	}

	const findView = (): View => {
		for (let attempt = 0; attempt < 400; attempt++) {
			const span = p.exp(p.random(p.log(0.004), p.log(1.6)))
			const view: View = {
				x: p.random(-2.1, 0.9),
				y: p.random(-1.4, 1.4),
				span,
				frequency: p.random(20, 140),
				amount: p.random(1) < 0.3 ? 0 : p.random(0.002, 0.03),
				// Deeper views need more iterations to show their detail
				iterations: p.floor(p.constrain(120 - 40 * p.log(span), 100, 400)),
				bands: p.random([1, 2, 3, 5, 8, 13]),
			}
			if (isRich(view)) return view
		}
		return {
			...FALLBACK,
			frequency: 80.2,
			amount: 0.01,
			iterations: 100,
			bands: 1,
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const view = findView()
		const shuffled = p.shuffle(colors)
		const rgb = shuffled.flatMap((hex) => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255]
		})
		while (rgb.length < MAX_COLORS * 3) rgb.push(0)
		const inside = p.color(p.random(colors))

		p.background(0)
		fractal.setUniform("center", [view.x, view.y])
		fractal.setUniform("span", view.span)
		fractal.setUniform("angle", p.random(p.TWO_PI))
		fractal.setUniform("frequency", view.frequency)
		fractal.setUniform("amount", view.amount)
		fractal.setUniform("iterations", view.iterations)
		fractal.setUniform("colors", rgb)
		fractal.setUniform("colorCount", shuffled.length)
		fractal.setUniform("bands", view.bands)
		fractal.setUniform("offset", p.random(1))
		fractal.setUniform("insideColor", [
			p.red(inside) / 255,
			p.green(inside) / 255,
			p.blue(inside) / 255,
		])
		p.filter(fractal)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "fractal",
	})
}

new p5(sketch)
