import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 800
const BASE_W = 600
const BASE_H = 800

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

	const cruz = (x: number, y: number, d: number): void => {
		const r = d * 0.5
		p.line(x - r, y - r, x + r, y + r)
		p.line(x - r, y + r, x + r, y - r)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit

		p.push()
		p.scale(unit)
		p.background(rcol())
		p.stroke(255, 16)
		p.strokeWeight(1)
		const des = p.floor(p.random(2, 8))
		for (let i = -des; i < w + h; i += des) {
			p.line(-2, i, i, -2)
		}
		for (let i = 0; i < 500; i++) {
			const x = w * 0.5 + w * 0.5 * p.random(-1, 1) * p.random(1)
			const y = h * 0.5 + h * 0.5 * p.random(-1, 1) * p.random(1)
			const t = p.random(20, 100) * p.random(1) * p.random(1)
			const a = p.random(p.PI)
			const c1 = rcol()
			let c2 = rcol()
			while (colors.length > 1 && c1 === c2) c2 = rcol()

			p.stroke(0, 4)
			p.noFill()
			for (let j = 5; j >= 1; j--) {
				p.strokeWeight(j)
				p.ellipse(x, y, t, t)
			}
			p.noStroke()
			p.fill(c1)
			p.arc(x, y, t, t, p.PI * 1.5 + a, p.PI * 3.5 - a, p.OPEN)
			p.fill(c2)
			p.arc(x, y, t, t, p.PI * 1.5 - a, p.PI * 1.5 + a, p.OPEN)

			p.stroke(rcol())
			const tt = t * 0.1
			p.strokeWeight(tt * 0.5)
			const cc = Math.trunc(p.random(-4, 6))
			for (let k = 0; k < cc; k++) {
				cruz(x + t * 0.65 + tt * k * 1.6, y - t * 0.25, tt)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "esferitas",
	})
}

new p5(sketch)
