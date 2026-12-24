import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { createWarp, rgba } from "../../helpers/qudes.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	const warp = createWarp(p, 50)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		warp.reset()
		// Drawn in a space 960 units on the short side, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit

		p.push()
		p.scale(unit)
		p.background(255)
		p.stroke(0)
		p.strokeWeight(1)

		// Fine grid of warped tiles, outlined in black
		const cc = p.floor(p.random(40, 50) * 4)
		const ww = width / cc
		const hh = height / cc
		for (let j = -5; j < cc + 5; j++) {
			for (let i = -5; i < cc + 5; i++) {
				p.fill(rcol())
				warp.vrect(i * ww, j * hh, ww * 0.6, hh * 0.6)
			}
		}

		// Scattered squares with a drop shadow and a disc
		for (let i = 0; i < 140; i++) {
			const x = p.random(width)
			const y = p.random(height)
			const s =
				width *
				p.random(0.1, 0.5) *
				p.random(1) *
				p.random(1) *
				p.random(0.5, 1)

			p.fill(0)
			warp.vrect(x + 5, y + 5, s, s)
			p.fill(rcol())
			warp.vrect(x, y, s, s)

			p.stroke(rgba(p, rcol(), 24))
			p.fill(rcol())
			warp.circle(x, y, s * 0.8)

			p.fill(rcol())
			if (p.random(1) < 0.5) warp.vrect(x, y, s * 0.5, s * 0.5)
			p.fill(rcol())
			if (p.random(1) < 0.1) warp.vrect(x, y, s * 0.1, s * 0.1)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "razon",
	})
}

new p5(sketch)
