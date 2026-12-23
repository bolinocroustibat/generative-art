import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// An avocado built from construction lines: boxes and their inscribed ellipses, with a brown pit
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: p5.Color[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		palette = colors.map((c) => p.color(c))
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(getColor(p.random(palette.length)))
		// The original was 600 x 600 and sized the avocado from its width
		palta(p.width * 0.5, p.height * 0.5, p.min(p.width, p.height) * 0.6)
	}

	const palta = (x: number, y: number, s: number): void => {
		const w = s * p.random(0.6, 0.8)
		const h = s

		p.rectMode(p.CENTER)
		p.noFill()
		p.stroke(0, 200)
		p.strokeWeight(s / 360)
		p.rect(x, y, w, h)
		p.ellipse(x, y, w, h)

		let ms = p.random(0.22, 0.4)

		const xx = x
		let yy = y - h * 0.5 + h * ms * 0.5
		let ww = w * p.random(0.3, 0.5)
		let hh = h * ms
		p.rect(xx, yy, ww, hh)
		p.ellipse(xx, yy, ww, hh)
		ms = 1 - ms
		yy = y + h * 0.5 - h * ms * 0.5
		ww = w
		hh = h * ms
		p.rect(xx, yy, w, hh)
		p.ellipse(xx, yy, ww, hh)

		const cs = w * p.random(0.3, 0.38)
		p.fill(120, 80, 10)
		p.ellipse(x, yy, cs, cs * p.random(1, 1.2))
	}

	const getColor = (value: number): p5.Color => {
		const n = palette.length
		const v = p.abs(value) % n
		const c1 = palette[p.floor(v % n)]
		const c2 = palette[p.floor((v + 1) % n)]
		return p.lerpColor(c1, c2, v % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "palta",
	})
}

new p5(sketch)
