import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const LAYERS = 20

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for the per-vertex alpha of the shadow stripes
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(9999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	// Picks a color different from the others; gives up after a while on tiny palettes
	const distinct = (...others: p5.Color[]): p5.Color => {
		let col = rcol()
		for (let k = 0; k < 100; k++) {
			if (!others.some((o) => o.toString() === col.toString())) break
			col = rcol()
		}
		return col
	}

	// Discs and half-canvas triangles stacked over a flat color, each layer laid
	// over a veil of fine stripes whose alpha fades along their length
	const generate = (): void => {
		p.randomSeed(seed)
		const size = p.dist(0, 0, p.width, p.height)
		const col1 = rcol()
		const col2 = distinct(col1)
		distinct(col1, col2)
		let sub = p.floor(p.random(40, 260))
		sub -= sub % 2
		p.background(col1)
		p.noStroke()
		// Processing's top-left origin
		p.translate(-p.width / 2, -p.height / 2)
		for (let i = 0; i < LAYERS; i++) {
			const ss = ((size * 2) / sub) * p.floor(p.random(sub * 0.1, sub * 0.4))
			const rnd = p.floor(p.random(3))

			shadow(p.floor(p.random(2)), sub)
			p.fill(rcol())
			if (rnd === 0) {
				p.ellipse(p.width / 2, p.height / 2, ss, ss, 96)
			} else if (rnd === 1) {
				const w = p.width
				const h = p.height
				if (p.random(1) < 0.5) {
					if (p.random(1) < 0.5) p.triangle(0, 0, w, h, w, 0)
					else p.triangle(0, h, w, h, w, 0)
				} else {
					if (p.random(1) < 0.5) p.triangle(0, h, w, h, 0, 0)
					else p.triangle(0, h, w, 0, 0, 0)
				}
			}
		}
	}

	// cc stripes across the diagonal, turned a quarter turn either way
	const shadow = (dir: number, cc: number): void => {
		const size = p.dist(0, 0, p.width, p.height)
		const ss = size / cc
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.rotate(p.HALF_PI * (dir + 0.5))
		p.translate(-size * 0.5, -size * 0.5)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < cc; i++) {
			const even = i % 2 === 0
			const top = even ? p.color(0, 10) : p.color(255, 0)
			const bottom = even ? p.color(0, 0) : p.color(255, 10)
			const corners: [number, number, p5.Color][] = [
				[i * ss, 0, top],
				[i * ss + ss, 0, top],
				[i * ss + ss, size, bottom],
				[i * ss, size, bottom],
			]
			for (const k of [0, 1, 2, 0, 2, 3]) {
				const [x, y, c] = corners[k]
				p.fill(c)
				p.vertex(x, y)
			}
		}
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
			generate()
		},
		algorithmName: "minimal",
	})
}

new p5(sketch)
