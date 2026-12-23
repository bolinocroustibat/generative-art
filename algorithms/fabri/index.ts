import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)

		// The Processing sketch was 2048 x 2048 with a 128 px grid
		const unit = p.min(p.width, p.height) / 2048
		const sep = 128 * unit

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		const sub = p.floor(p.random(20))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const nw = p.floor(p.random(1, r.w / sep)) * sep
			const nh = p.floor(p.random(1, r.h / sep)) * sep
			rects.push({ x: r.x, y: r.y, w: nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y, w: r.w - nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y + nh, w: r.w - nw, h: r.h - nh })
			rects.push({ x: r.x, y: r.y + nh, w: nw, h: r.h - nh })
			rects.splice(ind, 1)
		}

		p.stroke(0, 10)
		for (const r of rects) {
			p.fill(0)
			p.rect(r.x, r.y, r.w, r.h)

			// Frequency in radians per pixel of the original 2048 px canvas
			const freq = p.random(p.random(0.5), 10)
			const steps = r.h / unit
			// Processing ignores an empty shape; p5 2.x throws on one
			if (steps < 3) continue
			p.fill(255)
			p.beginShape()
			for (let j = 0; j < steps; j++) {
				const xx = (p.cos(freq * j) * 0.5 + 0.5) * r.w
				p.vertex(r.x + xx, r.y + j * unit)
			}
			p.endShape(p.CLOSE)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "fabri",
	})
}

new p5(sketch)
