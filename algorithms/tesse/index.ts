import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { grid, paletteColor } from "../../helpers/tesse.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (v?: number): p5.Color =>
		paletteColor(p, colors, v ?? p.random(colors.length))

	// Stroke sizes are drawn for a 960 px canvas, scaled to the canvas
	const unit = (): number => p.min(p.width, p.height) / 960

	// Tilted parallelograms in a woven layout, each split into a checkerboard of two shades
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(200)

		const sw = p.floor(p.random(4, 12))
		const ww = p.width / sw
		const sh = p.floor(p.random(4, 12))
		const hh = p.height / sh

		const s1 = p.floor(p.random(2, 10) * p.random(0.8, 1))
		const s2 = p.floor(p.random(2, 10) * p.random(0.8, 1))
		const aw = p.random(0.2)
		const ah = p.random(0.9)

		p.strokeWeight(unit())
		p.stroke(0, 20)
		for (let j = -3; j < sh + 2; j++) {
			for (let i = -3; i < sw + 2; i++) {
				const x = (i + 0.5) * ww
				const y = (j + 0.5) * hh
				const ind = Math.abs((i + j + Math.trunc(j / 2)) % 4)
				const dark = ((i + j) % 2) * 0.08
				const c1 = p.lerpColor(getColor(ind), p.color(0), dark)
				const c2 = p.lerpColor(getColor(ind + 2), p.color(0), dark)
				drawMosaic(
					x,
					y,
					ww,
					hh,
					Math.abs(i) % 2 >= 1,
					Math.abs(j) % 2 >= 1,
					s1,
					s2,
					aw,
					ah,
					c1,
					c2,
				)
			}
		}
	}

	const drawMosaic = (
		cx: number,
		cy: number,
		w: number,
		h: number,
		i1: boolean,
		i2: boolean,
		s1: number,
		s2: number,
		aw: number,
		ah: number,
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		const x = cx - w * 0.5
		const y = cy - h * 0.5
		const dx = w * aw
		const dy = h * ah
		if (i1) {
			const dw = i2 ? -1 : 1
			grid(
				p,
				x - dx * dw,
				y - dy,
				x + dx * dw,
				y + h - dy,
				x + w + dx * dw,
				y + h + dy,
				x + w - dx * dw,
				y + dy,
				s1,
				s2,
				c1,
				c2,
			)
		} else {
			const dir = i2 ? -1 : 1
			grid(
				p,
				x - dx * dir,
				y + dy,
				x + w - dx * dir,
				y - dy,
				x + w + dx * dir,
				y + h - dy,
				x + dx * dir,
				y + h + dy,
				s2,
				s1,
				c1,
				c2,
			)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tesse",
	})
}

new p5(sketch)
