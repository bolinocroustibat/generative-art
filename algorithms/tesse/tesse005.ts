import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { createLine, paletteColor } from "../../helpers/tesse.ts"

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

	// Woven field of tilted quads in alternating directions, colored by a noise field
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
		const opts = { detMax: 0.04, ampMin: 0.8, ampMul: 6.6 }
		createLine(p, 0, 0, ww, 0, 2, opts)
		createLine(p, 0, 0, ww, 0, 2, opts)

		p.random(4, 40)
		p.random(1)
		p.random(4, 40)
		p.random(1)
		const aw = p.random(0, 1) * p.random(1)
		const ah = p.random(0, 1) * p.random(1)

		const desCol = p.random(1000)
		const detCol = p.random(0.008)
		p.noStroke()
		for (let j = -2; j < sh + 2; j++) {
			for (let i = -2; i < sw + 2; i++) {
				const cx = (i + 0.5) * ww
				const cy = (j + 0.5) * hh
				p.fill(
					getColor(p.noise(desCol + cx * detCol, desCol + cy * detCol) * 20),
				)
				const x = cx - ww * 0.5
				const y = cy - hh * 0.5
				const dx = ww * aw
				const dy = hh * ah
				const flip = Math.abs(j) % 2 >= 1 ? -1 : 1
				if (Math.abs(i) % 2 >= 1) {
					p.quad(
						x - dx * flip,
						y - dy,
						x + dx * flip,
						y + hh - dy,
						x + ww + dx * flip,
						y + hh + dy,
						x + ww - dx * flip,
						y + dy,
					)
				} else {
					p.quad(
						x - dx * flip,
						y + dy,
						x + ww - dx * flip,
						y - dy,
						x + ww + dx * flip,
						y + hh - dy,
						x + dx * flip,
						y + hh + dy,
					)
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tesse/tesse005",
	})
}

new p5(sketch)
