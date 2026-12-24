import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(getRandomColor(p, colors))

	const withAlpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		p.background("#d1ccc2")
		p.push()
		// Top-left origin
		p.translate(-p.width / 2, -p.height / 2)
		// Grid sizes are given for a 960 px wide canvas
		const unit = p.width / 960
		p.noStroke()
		for (let i = 0; i < 220; i++) {
			const grid = 20 * unit * p.floor(p.random(1, 3))
			let w = p.width * p.random(0.01, 0.14)
			let h = p.height * p.random(0.1, 0.34)
			w = p.max(w, 20 * unit)
			h = p.max(h, 20 * unit)
			w -= w % grid
			h -= h % grid
			let x = p.random(p.width - w - grid)
			let y = p.random(p.height - h - grid)
			x -= x % (grid * 2)
			y -= y % (grid * 2)
			x += grid
			y += grid
			const c1 = rcol()
			const a1 = p.random(200, 250)
			const c2 = rcol()
			p.blendMode(p.BLEND)
			shadow(x, y, w, h)
			p.fill(withAlpha(rcol(), 200))
			p.rect(x, y, w, h)
			p.blendMode(p.ADD)
			grad(x, y, w, h, c1, a1, c2, 0)
		}
		p.pop()
		p.blendMode(p.BLEND)
	}

	const shadow = (x1: number, y1: number, w: number, h: number): void => {
		const sel = p.floor(p.random(4))
		const x2 = x1 + w
		const y2 = y1 + h
		const amp = 2
		const dark = p.color(0, 60)
		const clear = p.color(0, 0)
		const quad = (pts: number[][]): void => {
			p.beginShape()
			pts.forEach((pt, k) => {
				p.fill(k < 2 ? dark : clear)
				p.vertex(pt[0], pt[1])
			})
			p.endShape(p.CLOSE)
		}
		if (sel === 0)
			quad([
				[x1, y1],
				[x1, y2],
				[x1 - w * amp, y2],
				[x1 - w * amp, y1],
			])
		else if (sel === 1)
			quad([
				[x2, y1],
				[x2, y2],
				[x2 + w * amp, y2],
				[x2 + w * amp, y1],
			])
		else if (sel === 2)
			quad([
				[x1, y1],
				[x2, y1],
				[x2, y1 - h * amp],
				[x1, y1 - h * amp],
			])
		else
			quad([
				[x1, y2],
				[x2, y2],
				[x2, y2 + h * amp],
				[x1, y2 + h * amp],
			])
	}

	const grad = (
		x: number,
		y: number,
		w: number,
		h: number,
		col1: p5.Color,
		alp1: number,
		col2: p5.Color,
		alp2: number,
	): void => {
		const val = p.floor(p.random(4))
		p.beginShape()
		p.fill(withAlpha(col1, alp1))
		if (val !== 0) p.vertex(x, y)
		if (val !== 1) p.vertex(x + w, y)
		p.fill(withAlpha(col2, alp2))
		if (val !== 2) p.vertex(x + w, y + h)
		if (val !== 3) p.vertex(x, y + h)
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cccxnn",
	})
}

new p5(sketch)
