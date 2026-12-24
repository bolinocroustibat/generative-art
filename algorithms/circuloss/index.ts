import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 800
const BASE_W = 800
const BASE_H = 800

type Disc = { x: number; y: number; r: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	// Scale from sketch units to pixels, and the canvas size in sketch units
	let unit = 1
	let w = BASE_W
	let h = BASE_H

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit

		// The original drew white discs on a black mask and kept only bright pixels
		const mask: Disc[] = []
		for (let i = 0; i < 5; i++) {
			let x = w * p.random(0.2, 0.8)
			let y = h * p.random(0.2, 0.8)
			x += (w / 2 - x) * 0.5
			// The original pulls y toward the center using x
			y += (h / 2 - x) * 0.5
			const s = p.pow(2, p.random(2, 8))
			mask.push({ x, y, r: s / 2 })
		}
		const inMask = (x: number, y: number): boolean =>
			mask.some((d) => p.dist(x, y, d.x, d.y) < d.r - 0.5)

		p.push()
		p.scale(unit)
		p.background(240)
		p.noStroke()
		p.strokeCap(p.SQUARE)
		const black = p.color(0)
		const c = 400
		for (let i = 0; i < c; i++) {
			const col = p.color(rcol())
			const x = p.random(w)
			const y = p.random(h)
			if (!inMask(x, y)) continue
			const t = p.pow(2, p.floor(p.map(i, 0, c, 9, 2) + p.random(1)))
			let s = t * 0.04
			const dark = p.lerpColor(col, black, 0.05)
			p.strokeWeight(1)
			p.stroke(dark)
			p.fill(dark)
			p.ellipse(x - s, y - s, t, t)
			p.fill(col)
			p.ellipse(x, y, t, t)
			p.strokeWeight(s)
			s *= 2
			p.line(x - s, y - s, x + s, y + s)
			p.line(x + s, y - s, x - s, y + s)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circuloss",
	})
}

new p5(sketch)
