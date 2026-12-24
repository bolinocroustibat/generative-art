import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 600
const BASE_W = 800
const BASE_H = 600

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let frame = 0
	let ready = false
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
		p.noiseSeed(seed)
		ready = true
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const poly = (
		x: number,
		y: number,
		dim: number,
		cant: number,
		ang: number,
	): void => {
		const r = dim / 2
		const da = p.TWO_PI / cant
		p.beginShape()
		for (let i = 0; i < cant; i++) {
			p.vertex(x + p.cos(ang + da * i) * r, y + p.sin(ang + da * i) * r)
		}
		p.endShape(p.CLOSE)
	}

	// Same seed every frame: the shapes drift slowly along the noise field
	p.draw = (): void => {
		if (!ready) return
		p.randomSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit

		p.push()
		p.scale(unit)
		const cbac = rcol()
		p.background(cbac)
		p.stroke(p.red(cbac) + 20, p.green(cbac) + 20, p.blue(cbac) + 20)
		p.strokeWeight(1)
		for (let i = -(p.frameCount % 20); i < w + h; i += 20) {
			p.line(i, -2, -2, i)
		}

		for (let i = 0; i < 80; i++) {
			const det = frame * p.random(0.02)
			const x = p.random(-w / 2, w / 2) + p.noise(i * 20 + det) * w
			const y = p.random(-h / 2, h / 2) + p.noise(i * 65.4 + det) * h
			let dim = p.random(20, 200)
			const cant = p.floor(p.random(3, 6))
			const ang = p.random(p.TWO_PI)
			const col = rcol()
			p.noFill()
			p.stroke(col)
			p.strokeWeight(p.max(dim * p.random(0.05), 1))
			const r = p.floor(p.random(3))
			if (r === 0) poly(x, y, dim, cant, ang)
			else if (r === 1) {
				dim *= p.random(0.9)
				p.noStroke()
				p.fill(p.red(col), p.green(col), p.blue(col), 50)
				p.ellipse(x, y, dim, dim)
				p.fill(col)
				p.ellipse(x, y, dim * 0.8, dim * 0.8)
			}
			if (p.random(4) < 2 && r === 1) {
				p.stroke(rcol())
				p.strokeCap(p.SQUARE)
				p.line(x - dim / 2, y - dim / 2, x + dim / 2, y + dim / 2)
				p.line(x + dim / 2, y - dim / 2, x - dim / 2, y + dim / 2)
			}
		}
		p.pop()
		frame++
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			frame = 0
			seed = p.floor(p.random(999999))
			p.noiseSeed(seed)
		},
		algorithmName: "polys",
	})
}

new p5(sketch)
