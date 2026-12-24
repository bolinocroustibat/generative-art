import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 800
const BASE = 800

// A thousand interface loaders: ring spinners with a progress slice around a dark core,
// and the occasional rounded progress bar, scattered over a white page.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const color = (index: number): string => colors[index % colors.length]

	const bar = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		s: number,
		c: number,
		cl: string,
	): void => {
		p.push()
		p.strokeWeight(s)
		p.stroke(color(1))
		p.line(x1, y1, x2, y2)
		p.stroke(cl)
		p.line(x1, y1, x1 + (x2 - x1) * c, y1 + (y2 - y1) * c)
		p.pop()
	}

	const loader = (
		x: number,
		y: number,
		s: number,
		c: number,
		cl: string,
	): void => {
		p.push()
		p.noStroke()
		p.fill(226)
		p.ellipse(x, y, s, s)
		p.fill(cl)
		p.arc(x, y, s, s, p.PI * 1.5, p.PI * (1.5 + c * 2))
		p.fill(0, 18)
		p.ellipse(x, y, s * 0.69, s * 0.69)
		p.fill(color(2))
		p.ellipse(x, y, s * 0.6, s * 0.6)
		p.pop()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE, p.height / BASE)
		const width = p.width / unit
		const height = p.height / unit
		p.background(252)
		p.push()
		p.scale(unit)
		for (let i = 0; i < 1000; i++) {
			const xx = p.random(width)
			const yy = p.random(height)
			const s = p.random(10, 380) * p.random(1)
			const cl = color(3 + p.floor(p.random(3)))
			if (p.random(100) < 80) {
				loader(xx, yy, s, p.random(1), cl)
			} else {
				bar(
					xx - s / 2,
					yy,
					xx + s / 2,
					yy,
					s * p.random(0.04, 0.12),
					p.random(1),
					cl,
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
		algorithmName: "taptap",
	})
}

new p5(sketch)
