// Shared sketch for tratra and tratrab: clusters of translucent rectangles on a
// hexagonal set of angles, drawn in a space where the short side is 960 units.
import type p5 from "p5"

import { getCanvasDimensions } from "./canvasDimensions.ts"
import { getColorPalette } from "./colorUtils.ts"
import { setupKeyboardControls } from "./keyboardControls.ts"

export type TratraSettings = {
	name: string
	// "cluster": one color per cluster; "scattered": a color per rectangle, picked
	// from the noise value multiplied by a packed palette color
	colorMode: "cluster" | "scattered"
}

export const tratraSketch =
	(settings: TratraSettings) =>
	(p: p5): void => {
		let seed: number
		let colors: string[] = []

		p.setup = async (): Promise<void> => {
			const dimensions = getCanvasDimensions(p)
			p.createCanvas(dimensions.width, dimensions.height, p.P2D)
			p.pixelDensity(2)
			colors = await getColorPalette()
			seed = p.floor(p.random(999999))
			generate()
		}

		const getColor = (v: number): p5.Color => {
			let value = Math.abs(v) % colors.length
			if (!Number.isFinite(value)) value = 0
			const c1 = p.color(colors[Math.floor(value) % colors.length])
			const c2 = p.color(colors[Math.floor(value + 1) % colors.length])
			return p.lerpColor(c1, c2, (value % 1) ** 1.1)
		}

		// The color as a signed 32-bit ARGB integer
		const packed = (c: p5.Color): number =>
			(255 << 24) | (p.red(c) << 16) | (p.green(c) << 8) | p.blue(c) | 0

		const generate = (): void => {
			p.randomSeed(seed)
			p.noiseSeed(seed)
			p.resetMatrix()
			p.background(250)

			const unit = p.min(p.width, p.height) / 960
			const w = p.width / unit
			const h = p.height / unit
			p.scale(unit)

			const detCol = p.random(10000)
			const desCol = p.random(0.0001)
			const detSca = p.random(10000)
			const desSca = p.random(0.02)

			p.rectMode(p.CENTER)
			p.noStroke()
			const count = p.floor((300 * w * h) / 960 ** 2)
			for (let i = 0; i < count; i++) {
				const x = p.random(w)
				const y = p.random(h)
				const aw = p.random(0.2, 30 * p.random(1) ** 2)
				const ah = p.random(0.2, 30 * p.random(1) ** 0.5)
				const sca =
					p.random(0.2, 1.6) * p.noise(desSca + x * detSca, desSca + y + detSca)
				p.push()
				p.translate(x, y)
				p.rotate((p.TWO_PI / 6) * p.floor(p.random(6)))

				const n = p.noise(desCol + x * detCol, desCol + y * detCol)
				const clusterColor = getColor(n * 8)
				const base = n * packed(getColor(8))
				const size = p.floor(p.random(80, 100) * sca)
				for (let k = 0; k < 20; k++) {
					const c =
						settings.colorMode === "cluster"
							? clusterColor
							: getColor(base + p.random(1))
					p.fill(
						p.red(c),
						p.green(c),
						p.blue(c),
						p.random(p.random(100, 220), 250),
					)
					p.rect(
						size * p.random(-0.5, 0.5),
						size * p.random(-0.5, 0.5),
						p.random(size) * aw,
						p.random(size) * ah,
					)
				}
				p.pop()
			}
		}

		p.keyPressed = setupKeyboardControls(p, {
			generateFn: () => {
				seed = p.floor(p.random(999999))
				generate()
			},
			algorithmName: settings.name,
		})
	}
