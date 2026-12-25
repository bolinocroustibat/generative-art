import type p5 from "p5"
import { getCanvasDimensions } from "./canvasDimensions.ts"
import { getColorPalette, getInterpolatedColor } from "./colorUtils.ts"
import { setupKeyboardControls } from "./keyboardControls.ts"
import { simplexNoise } from "./simplexNoise.ts"

// Shared by orderco, orderco03 and ordercurveop: a checkerboard of quads
// stretched by power curves and a random per-cell multiplier, then bent by
// a simplex displacement field. Drawn in a 960 x 960 space, scaled to the canvas.

export type OrdercoOptions = {
	algorithmName: string
	cellScale: number // grid density factor
	powerRange: number // upper bound of the power curve exponents
	colorChance: number // chance a cell is black or white instead of a palette color
	seed?: number
}

const SPACE = 960

const withAlpha = (p: p5, color: p5.Color, alpha: number): p5.Color => {
	return p.color(p.red(color), p.green(color), p.blue(color), alpha)
}

export const createOrderco = (options: OrdercoOptions): ((p: p5) => void) => {
	const sketch = (p: p5): void => {
		let seed: number
		let colors: string[] = []

		p.setup = async (): Promise<void> => {
			const dimensions = getCanvasDimensions(p)
			p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
			p.pixelDensity(2)
			colors = await getColorPalette()
			seed = options.seed ?? p.floor(p.random(999999))
			generate()
		}

		const generate = (): void => {
			p.randomSeed(seed)
			p.noiseSeed(seed)
			const gl = p.drawingContext as WebGLRenderingContext
			gl.disable(gl.DEPTH_TEST)
			const rcol = (): p5.Color =>
				p.color(colors[p.floor(p.random(colors.length))])

			p.background(getInterpolatedColor(p, colors, p.random(colors.length)))
			p.push()
			p.translate(-p.width / 2, -p.height / 2)
			p.scale(p.max(p.width, p.height) / SPACE)
			p.translate(-SPACE * 0.2, -SPACE * 0.2)
			p.scale(1.4)

			const desAng = p.random(1000)
			const detAng = p.random(0.0002, 0.0003) * 4
			const desAmp = p.random(1000)
			const detAmp = p.random(0.0001, 0.0003) * 5
			const desDes = p.random(1000)
			const detDes = p.random(0.0002, 0.0003) * 0.2
			const def = (x: number, y: number): [number, number] => {
				const ang = simplexNoise(desAng + x * detAng, desAng + y * detAng)
				const amp = simplexNoise(desAmp + x * detAmp, desAmp + y * detAmp) * 500
				const des = simplexNoise(desDes + x * detDes, desDes + y * detDes) * amp
				return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
			}

			const cw = p.floor(p.random(12, 20) * 20 * options.cellScale)
			const ch = p.floor(p.random(12, 30) * 15 * options.cellScale)
			const ww = 1 / cw
			const hh = 1 / ch
			const pick = (): number => {
				const v = p.random(1, options.powerRange)
				return p.random(1) < 0.5 ? 1 / v : v
			}
			const pw1 = pick()
			const pw2 = pick()
			const ph1 = pick()
			const ph2 = pick()

			// two unused noise offsets and details, kept so a seed gives the same picture
			for (let k = 0; k < 4; k++) p.random()

			p.noStroke()
			for (let j = 0; j < ch; j++) {
				const pwrh1 = p.map(j, 0, ch, ph1, ph2)
				const pwrh2 = p.map(j + 1, 0, ch, ph1, ph2)
				for (let i = 0; i < cw; i++) {
					const pwrw1 = p.map(i, 0, cw, pw1, pw2)
					const pwrw2 = p.map(i + 1, 0, cw, pw1, pw2)
					const mult = p.random(120) * p.random(0.5, 1)
					const x1 = (i * ww) ** pwrw1 * SPACE * mult
					const x2 = ((i + 1) * ww) ** pwrw2 * SPACE * mult
					const y1 = (j * hh) ** pwrh1 * SPACE * mult
					const y2 = ((j + 1) * hh) ** pwrh2 * SPACE * mult
					const p1 = def(x1, y1)
					const p2 = def(x2, y1)
					const p3 = def(x2, y2)
					const p4 = def(x1, y2)

					let col = rcol()
					if (p.random(1) < options.colorChance) {
						col = (i + j) % 2 === 0 ? p.color(255) : p.color(0)
					}
					p.beginShape()
					p.fill(col)
					p.vertex(p4[0], p4[1])
					p.vertex(p1[0], p1[1])
					p.vertex(p2[0], p2[1])
					p.fill(withAlpha(p, col, 120))
					p.vertex(p3[0], p3[1])
					p.endShape()
				}
			}
			p.pop()
		}

		p.keyPressed = setupKeyboardControls(p, {
			generateFn: () => {
				seed = p.floor(p.random(999999))
				generate()
			},
			algorithmName: options.algorithmName,
		})
	}

	return sketch
}
