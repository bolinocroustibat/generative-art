import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import wordsSource from "./palabras.txt?raw"

// palabrasAleatorias (2014): a random Spanish word as a title and two more as a
// subtitle, over fat gradient strokes in one hue on a complementary ground.
// The original loaded the Snowball Spanish vocabulary from the web; the port uses a
// local list of Spanish words. Helvetica Bold becomes a CSS font stack.
// The Processing sketch was 600 x 800 and built its colors in HSB (0 to 256)
const BASE_W = 600
const BASE_H = 800
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif'

type Hsb = [number, number, number]

const palabras = wordsSource
	.split("\n")
	.map((word) => word.trim())
	.filter((word) => word.length > 0)

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		generate()
	}

	// HSB with every channel in 0 to 256, like colorMode(HSB, 256)
	const hsbToCss = ([hue, sat, bri]: Hsb): string => {
		const h = ((((hue / 256) * 6) % 6) + 6) % 6
		const s = p.constrain(sat / 256, 0, 1)
		const v = p.constrain(bri / 256, 0, 1)
		const i = Math.floor(h)
		const f = h - i
		const a = v * (1 - s)
		const b = v * (1 - s * f)
		const c = v * (1 - s * (1 - f))
		const rgb = [
			[v, c, a],
			[b, v, a],
			[a, v, c],
			[a, b, v],
			[c, a, v],
			[v, a, b],
		][i]
		return `rgb(${rgb[0] * 255}, ${rgb[1] * 255}, ${rgb[2] * 255})`
	}

	const lerpHsb = (c1: Hsb, c2: Hsb, t: number): Hsb => [
		c1[0] + (c2[0] - c1[0]) * t,
		c1[1] + (c2[1] - c1[1]) * t,
		c1[2] + (c2[2] - c1[2]) * t,
	]

	const dot = (x: number, y: number, d: number, color: string): void => {
		if (d <= 0) return
		ctx.fillStyle = color
		ctx.beginPath()
		ctx.arc(x, y, d / 2, 0, p.TWO_PI)
		ctx.fill()
	}

	const pick = (): string => palabras[p.floor(p.random(palabras.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit
		p.push()
		p.scale(unit)

		const hue = p.random(256)
		ctx.fillStyle = hsbToCss([
			(hue + 128) % 256,
			p.random(60, 120),
			p.random(180),
		])
		ctx.fillRect(0, 0, w, h)
		const cant = p.floor(p.random(10, 50))
		for (let i = 0; i < cant; i++) {
			const x1 = p.random(-100, w + 100)
			const y1 = p.random(-100, h + 100)
			const x2 = p.random(-100, w + 100)
			const y2 = p.random(-100, h + 100)
			const r = p.floor(p.random(3))
			const c1: Hsb = [hue, p.random(120, 240), p.random(180, 256)]
			const c2: Hsb = [hue, p.random(120, 240), p.random(180, 256)]
			if (r === 0) {
				const tam1 = p.random(2, 5)
				const tam2 = p.random(5, 50)
				lineaGordita(x1, y1, x2, y2, tam1, tam2, c1, c2)
			} else {
				const tam1 = p.random(2, 50)
				let tam2 = p.random(2, 50)
				if (p.random(1) < 0.5) tam2 = tam1
				if (r === 1) lineaGordita2(x1, y1, x2, y2, tam1, tam2, c1, c2)
				else lineaGordita3(x1, y1, x2, y2, tam1, tam2, c1, c2)
			}
		}

		p.noStroke()
		p.fill(hsbToCss([(hue + 64) % 256, p.random(40), p.random(210, 256)]))
		p.textAlign(p.LEFT, p.TOP)
		p.textFont(FONT)
		p.textStyle(p.BOLD)
		p.textSize(96)
		let titulo = pick()
		let des = 0
		for (const letra of "gjpqy") {
			if (titulo.indexOf(letra) > 0) des = 16
		}
		titulo =
			titulo.substring(0, 1).toUpperCase() + titulo.substring(1).toLowerCase()
		p.text(titulo, 32, 50)
		p.textSize(32)
		p.text(`${pick()} + ${pick()}`, 37, 130 + des)
		p.pop()
	}

	const lineaGordita = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		anc1: number,
		anc2: number,
		col1: Hsb,
		col2: Hsb,
	): void => {
		const dis = p.dist(x1, y1, x2, y2)
		const ang = p.atan2(y2 - y1, x2 - x1)
		for (let i = 0; i < dis; i += 2) {
			const tam = p.map(i, 0, dis, anc1, anc2)
			const color = hsbToCss(lerpHsb(col1, col2, i / dis))
			dot(x1 + p.cos(ang) * i, y1 + p.sin(ang) * i, tam, color)
		}
	}

	const lineaGordita2 = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		anc1: number,
		anc2: number,
		col1: Hsb,
		col2: Hsb,
	): void => {
		const dis = p.dist(x1, y1, x2, y2)
		const ang = p.atan2(y2 - y1, x2 - x1)
		for (let i = 0; i < dis; i += 1) {
			const d1 = p.max(p.map(i, 0, dis, -0.8, 1), 0)
			const d2 = p.max(p.map(i, 0, dis, 1, -0.8), 0)
			const tam = d1 * anc1 + d2 * anc2
			const color = hsbToCss(lerpHsb(col1, col2, i / dis))
			dot(x1 + p.cos(ang) * i, y1 + p.sin(ang) * i, tam, color)
		}
	}

	const lineaGordita3 = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		anc1: number,
		anc2: number,
		col1: Hsb,
		col2: Hsb,
	): void => {
		const dis = p.dist(x1, y1, x2, y2)
		const ang = p.atan2(y2 - y1, x2 - x1)
		const e = Math.E - 1
		for (let i = 0; i < dis; i += 1) {
			const d1 = (Math.exp(p.map(i, 0, dis, 1, 0)) - 1) / e
			const d2 = (Math.exp(p.map(i, 0, dis, 0, 1)) - 1) / e
			let tam = d1 * anc1 + d2 * anc2
			tam /= 0.5 + p.map(Math.abs(dis / 2 - i), dis / 2, 0, 0, 0.5)
			const color = hsbToCss(lerpHsb(col1, col2, i / dis))
			dot(x1 + p.cos(ang) * i, y1 + p.sin(ang) * i, tam, color)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "palabrasaleatorias",
	})
}

new p5(sketch)
