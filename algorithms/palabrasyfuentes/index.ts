import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 800
const BASE_W = 600
const BASE_H = 800
// Mohave Bold is not available: a condensed bold stack stands in for it
const FONT = 'Mohave, Oswald, Impact, "Arial Narrow", sans-serif'

// Hue on Processing's 0-255 scale
const hue255 = (hex: string): number => {
	const n = Number.parseInt(hex.slice(1, 7), 16)
	const r = (n >> 16) & 255
	const g = (n >> 8) & 255
	const b = n & 255
	const max = Math.max(r, g, b)
	const d = max - Math.min(r, g, b)
	if (d === 0) return 0
	let h = 0
	if (max === r) h = ((g - b) / d) % 6
	else if (max === g) h = (b - r) / d + 2
	else h = (r - g) / d + 4
	h /= 6
	return (h < 0 ? h + 1 : h) * 255
}

// palabrasyfuentes (2014): shadowed polygons and stars, corner stripes and the word
// MOHAVE. Like the original, there is no background: each regeneration draws over
// the previous one (the first starts on Processing's default gray).
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		p.background(204)
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const forma = (
		x: number,
		y: number,
		d: number,
		c: number,
		ang: number,
	): void => {
		const r = d / 2
		const da = p.TWO_PI / c
		p.beginShape()
		for (let i = 0; i < c; i++) {
			p.vertex(x + p.cos(da * i + ang) * r, y + p.sin(da * i + ang) * r)
		}
		p.endShape(p.CLOSE)
	}

	const estrella = (
		x: number,
		y: number,
		d: number,
		c: number,
		ang: number,
		hun: number,
	): void => {
		const r = d / 2
		const da = p.TWO_PI / c
		p.beginShape()
		for (let i = 0; i < c; i += 0.5) {
			const rr = i % 1 === 0 ? r : r * hun
			p.vertex(x + p.cos(da * i + ang) * rr, y + p.sin(da * i + ang) * rr)
		}
		p.endShape(p.CLOSE)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit

		p.push()
		p.scale(unit)
		const cant = p.floor(p.random(500, 1000))
		for (let i = 0; i < cant; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const t = p.random(20, 220)
			const c = p.floor(p.random(3, 8))
			const ang = p.random(p.TWO_PI)
			const hun = p.random(0.5, 1)
			const star = p.random(1) >= 0.5
			p.noFill()
			p.stroke(0, 4)
			for (let j = 0; j < 10; j++) {
				p.strokeWeight(j)
				if (star) estrella(x, y, t, c, ang, hun)
				else forma(x, y, t, c, ang)
			}
			p.noStroke()
			p.fill(rcol())
			if (star) estrella(x, y, t, c, ang, hun)
			else forma(x, y, t, c, ang)
		}

		const tam = p.random(8, 20)
		const esp = p.random(tam * 0.2, tam * 0.5)
		const cc = Math.trunc(p.random(-2, 40))
		p.strokeWeight(tam / 2)
		p.strokeCap(p.ROUND)
		p.stroke(rcol())
		for (let i = 0; i < cc; i++) {
			p.line(-10 + (tam + esp) * i, -10, -10, -10 + (tam + esp) * i)
		}

		const col = rcol()
		p.noStroke()
		p.colorMode(p.HSB, 255)
		p.fill(hue255(col), 50, 255)
		p.colorMode(p.RGB, 255)
		p.textAlign(p.LEFT, p.TOP)
		p.textFont(FONT)
		p.textStyle(p.BOLD)
		p.textSize(108)
		p.text("MOHAVE", 20, 20)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "palabrasyfuentes",
	})
}

new p5(sketch)
