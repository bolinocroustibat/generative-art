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

	// Slanted rows of tiles with wavy edges, shifted by a random offset
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(rcol())

		const sw = p.floor(p.random(6, 16))
		const ww = p.width / sw
		const sh = p.floor(p.random(6, 16) * 2)
		const hh = p.height / sh

		p.translate(p.random(-ww), p.random(-hh))

		p.noiseDetail(2, 0.5)
		const opts = { detMax: 0.1, ampMin: 0.8, ampMul: 2.6 }
		const line1 = createLine(p, 0, 0, ww, 0, 40, opts)
		const line2 = createLine(p, 0, 0, ww, 0, 40, opts)

		p.noStroke()
		for (let j = -2; j < sh + 2; j++) {
			for (let i = -2; i < sw + 2; i++) {
				const x = i * ww
				const y = j * hh
				p.fill(getColor(Math.abs(((i + j) % 4) + Math.trunc(j / 2))))
				let dx = ww * 0.2
				p.beginShape()
				if (j % 2 >= 1) {
					vline(p, x, y, x + dx, y + hh, line2, false, true)
					vline(p, x, y, x + ww, y, line1, false, false)
					vline(p, x + ww, y, x + ww + dx, y + hh, line2, false, false)
					vline(p, x + ww + dx, y + hh, x + dx, y + hh, line1, true, false)
				} else {
					dx *= -1
					vline(p, x + ww - dx, y, x - dx, y, line1, true, false)
					vline(p, x - dx, y, x, y + hh, line2, true, false)
					vline(p, x, y + hh, x + ww, y + hh, line1, false, false)
					vline(p, x + ww - dx, y, x + ww, y + hh, line2, true, true)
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
		algorithmName: "tesse/tesse004",
	})
}

new p5(sketch)
