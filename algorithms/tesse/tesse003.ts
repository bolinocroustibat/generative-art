import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { createLine, paletteColor, vline } from "../../helpers/tesse.ts"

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

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// Stroke sizes are drawn for a 960 px canvas, scaled to the canvas
	const unit = (): number => p.min(p.width, p.height) / 960

	// Rows of bands bounded by a wavy line above and below, mirrored on alternate rows
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())

		const sw = p.floor(p.random(8, 20))
		const ww = p.width / sw
		const sh = p.floor(p.random(8, 20) * 2)
		const hh = p.height / sh

		p.noiseDetail(2, 0.5)
		const opts = { detMax: 0.2, ampMin: 0.6, ampMul: 2.2 }
		const line1 = createLine(p, 0, 0, ww, 0, 120, opts)
		createLine(p, 0, 0, ww, 0, 120, opts)

		p.stroke(0, 10)
		p.strokeWeight(unit())
		for (let j = -2; j < sh + 2; j++) {
			for (let i = -2; i < sw + 2; i++) {
				const x = (i + 0.5) * ww - ww * 0.5
				const y = (j + 0.5) * hh - hh * 0.5
				p.fill(getColor(Math.abs((i + j) % 4) + (j % 2)))
				p.beginShape()
				if (j % 2 >= 1) {
					vline(p, x, y, x + ww, y, line1, false, false)
					vline(p, x + ww, y + hh, x, y + hh, line1, true, false)
				} else {
					vline(p, x + ww, y, x, y, line1, true, false)
					vline(p, x, y + hh, x + ww, y + hh, line1, false, false)
				}
				p.endShape()
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tesse/tesse003",
	})
}

new p5(sketch)
