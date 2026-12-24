import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 800
const BASE_W = 600
const BASE_H = 800

type RGB = [number, number, number]

const clamp = (v: number): number => Math.min(255, Math.max(0, v))

// Processing's HSB on a 0-255 scale
const toHsb = ([r, g, b]: RGB): RGB => {
	const max = Math.max(r, g, b)
	const min = Math.min(r, g, b)
	const d = max - min
	let h = 0
	if (d > 0) {
		if (max === r) h = ((g - b) / d + 6) % 6
		else if (max === g) h = (b - r) / d + 2
		else h = (r - g) / d + 4
	}
	return [(h / 6) * 255, max === 0 ? 0 : (d / max) * 255, max]
}

const toRgb = ([h, s, v]: RGB): RGB => {
	const hh = (clamp(h) / 255) * 6
	const ss = clamp(s) / 255
	const vv = clamp(v)
	const i = Math.floor(hh) % 6
	const f = hh - Math.floor(hh)
	const p = vv * (1 - ss)
	const q = vv * (1 - ss * f)
	const t = vv * (1 - ss * (1 - f))
	const table: RGB[] = [
		[vv, t, p],
		[q, vv, p],
		[p, vv, t],
		[p, q, vv],
		[t, p, vv],
		[vv, p, q],
	]
	return table[i]
}

const sat = (c: RGB, amount: number): RGB => {
	const hsb = toHsb(c)
	hsb[1] += amount
	return toRgb(hsb)
}

const bri = (c: RGB, amount: number): RGB => {
	const hsb = toHsb(c)
	hsb[2] += amount
	return toRgb(hsb)
}

const css = ([r, g, b]: RGB): string => `rgb(${r | 0}, ${g | 0}, ${b | 0})`

// A field of tiny X marks under stacks of thirty nested wobbly quads, veiled by a
// palette gradient and finished with saturation and brightness grain. The original
// fetched a random palette from COLOURlovers; the port uses the active palette.
const sketch = (p: p5) => {
	let seed: number
	let colors: RGB[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// A CPU-backed context: two hundred thousand short strokes raster faster in software
		const element = document.createElement("canvas")
		element.getContext("2d", { willReadFrequently: true })
		p.createCanvas(dimensions.width, dimensions.height, p.P2D, element)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const palette = await getColorPalette()
		colors = palette.map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)] as RGB
		})
		seed = p.floor(p.random(9999999))
		generate()
	}

	const rcol = (): RGB => colors[p.floor(p.random(colors.length))]

	const quaad = (x: number, y: number, dim: number, def: number): void => {
		// The original reseeded here, so every layer of a stack shares its corners
		p.randomSeed(p.floor(x + y))
		const ang = p.random(p.TWO_PI)
		const cant = 4
		const da = p.TWO_PI / cant
		const r = dim / 2
		p.beginShape()
		for (let i = 0; i < cant; i++) {
			const deff = r - r * p.random(def)
			p.vertex(x + p.cos(ang + da * i) * deff, y + p.sin(ang + da * i) * deff)
		}
		p.endShape(p.CLOSE)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const width = p.width / unit
		const height = p.height / unit
		const bg = rcol()
		p.background(bg[0], bg[1], bg[2])
		p.push()
		p.scale(unit)

		ctx.lineWidth = 1
		ctx.lineCap = "round"
		for (let i = 0; i < 100000; i++) {
			const x = p.random(width)
			const y = p.random(height)
			ctx.strokeStyle = css(bri(rcol(), p.random(20, 100)))
			ctx.beginPath()
			ctx.moveTo(x + 2, y + 2)
			ctx.lineTo(x - 2, y - 2)
			ctx.moveTo(x + 2, y - 2)
			ctx.lineTo(x - 2, y + 2)
			ctx.stroke()
		}

		for (let i = 0; i < 8; i++) {
			const x = p.random(width)
			const y = p.random(height)
			const dim = p.random(BASE_W * 0.01, BASE_W * 2)
			const def = p.random(0.4, 1)
			p.noStroke()
			const dd = dim / 30
			const col = rcol()
			const b = Math.max(col[0], col[1], col[2])
			for (let j = 30; j > 0; j--) {
				p.randomSeed(j * 500)
				let c: RGB
				if (b < 30) c = bri(col, p.random(30))
				else if (b > 220) c = bri(col, p.random(-30))
				else c = sat(col, p.random(30))
				p.fill(c[0], c[1], c[2])
				quaad(x, y, j * dd, def)
			}
		}

		const c1 = rcol()
		const c2 = rcol()
		const alp = p.random(80, 200)
		const vertical = p.random(1) < 0.5
		const steps = vertical ? width : height
		for (let i = 0; i < steps; i++) {
			const t = i / steps
			p.stroke(
				c1[0] + (c2[0] - c1[0]) * t,
				c1[1] + (c2[1] - c1[1]) * t,
				c1[2] + (c2[2] - c1[2]) * t,
				alp,
			)
			if (vertical) p.line(i, 0, i, height)
			else p.line(0, i, width, i)
		}
		p.pop()

		p.loadPixels()
		const px = p.pixels
		for (let i = 0; i < px.length; i += 4) {
			const [r, g, b] = bri(
				sat([px[i], px[i + 1], px[i + 2]], p.random(-12, 12)),
				p.random(4),
			)
			px[i] = r
			px[i + 1] = g
			px[i + 2] = b
		}
		p.updatePixels()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
			generate()
		},
		algorithmName: "quadds",
	})
}

new p5(sketch)
