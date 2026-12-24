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

	const around = (x: number, y: number, d: number): [number, number] => {
		const ang = p.random(p.TWO_PI)
		return [x + p.cos(ang) * d, y + p.sin(ang) * d]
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
		const cc = p.floor(p.random(10, 40))
		for (let j = 0; j < cc; j++) {
			if (p.random(10) < 1) {
				p.noStroke()
				p.fill(rcol())
				const tc = p.random(40, 200)
				p.ellipse(p.random(w), p.random(h), tc, tc)
			}
			p.noFill()
			p.strokeWeight(p.floor(p.random(1.5, 3)))
			const x = p.random(w)
			const y = p.random(h)
			const d = p.random(40, 200)
			const [x1, y1] = around(x, y, d)
			const [x2, y2] = around(x, y, d)
			const [x3, y3] = around(x, y, d)
			const [x4, y4] = around(x, y, d)
			// A bundle of copies of one bezier, shifted along a direction
			const ang = p.random(p.TWO_PI)
			const step = p.random(2, 6) * p.random(2)
			const cant = p.floor(p.random(80, 180))
			const striped = p.floor(p.random(2)) !== 0
			p.stroke(colors[p.floor(p.random(colors.length))])
			for (let i = 0; i < cant; i++) {
				if (striped) p.stroke(colors[i % colors.length])
				const dx = p.cos(ang) * i * step
				const dy = p.sin(ang) * i * step
				p.bezier(
					x1 + dx,
					y1 + dy,
					x2 + dx,
					y2 + dy,
					x3 + dx,
					y3 + dy,
					x4 + dx,
					y4 + dy,
				)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "curvas",
	})
}

new p5(sketch)
