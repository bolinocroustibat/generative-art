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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit

		p.push()
		p.scale(unit)
		p.background(rcol())
		p.strokeWeight(2)
		for (let i = 0; i < 2000; i++) {
			const x = p.floor(p.random(w))
			const y = p.floor(p.random(h))
			const c1 = rcol()
			const c2 = rcol()
			let dx = x
			let dy = y
			// Highway: diagonal and vertical segments down to the left edge or the bottom
			while (dx > 0 && dy < h) {
				const x1 = dx
				const y1 = dy
				let x2 = dx
				let y2 = dy
				if (p.random(1) < 0.5) {
					const cant = p.floor(p.random(50, 100))
					x2 -= cant
					y2 += cant
				} else {
					const cant = p.floor(p.random(10, 50))
					y2 += cant
				}
				p.stroke(c2)
				p.line(x1, y1 + 3, x2, y2 + 3)
				p.stroke(c1)
				p.line(x1, y1 + 1, x2, y2 + 1)
				dx = x2
				dy = y2
			}
			// Road sign
			p.noStroke()
			p.fill(c2)
			p.rect(x, y + 2, 80, 10)
			p.fill(c1)
			p.rect(x, y, 80, 10)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mensajeautopistas",
	})
}

new p5(sketch)
