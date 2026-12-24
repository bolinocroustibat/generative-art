import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Square = { x: number; y: number; s: number }

// The original builds its colors in code (black and near white), so it has no palette
const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(240)

		// The original was 960 x 960: one square covering the canvas
		const unit = p.min(p.width, p.height) / 960
		const rects: Square[] = [{ x: 0, y: 0, s: p.max(p.width, p.height) }]

		const bb = 4 * unit

		const sub = p.floor(p.random(80))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const div = p.floor(p.random(2, 4))
			const ms = r.s / div
			if (ms < 5 * unit) continue
			for (let dy = 0; dy < div; dy++) {
				for (let dx = 0; dx < div; dx++) {
					rects.push({ x: r.x + dx * ms, y: r.y + dy * ms, s: ms })
				}
			}
			rects.splice(ind, 1)
		}

		p.strokeWeight(unit)
		for (const r of rects) {
			const xx = r.x + bb * 0.5
			const yy = r.y + bb * 0.5
			const ww = r.s - bb
			const hh = r.s - bb
			p.stroke(0, 6)
			p.fill(p.random(1) < 0.5 ? 248 : 0, 220)
			p.rect(xx, yy, ww, hh)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "planos",
	})
}

new p5(sketch)
