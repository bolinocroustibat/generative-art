import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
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

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		p.background(rcol())
		p.noFill()

		// Split the canvas many times, favoring the oldest rectangles
		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		for (let i = 0; i < 1400; i++) {
			const ind = Math.trunc(
				p.random(rects.length * p.random(0.5, 1) * p.random(0.2)),
			)
			const r = rects[ind]
			if (p.random(1) < 0.5) {
				const mw = r.w * p.random(0.2, 0.8)
				rects.push({ x: r.x, y: r.y, w: mw, h: r.h })
				rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: r.h })
			} else {
				const mh = r.h * p.random(0.2, 0.8)
				rects.push({ x: r.x, y: r.y, w: r.w, h: mh })
				rects.push({ x: r.x, y: r.y + mh, w: r.w, h: r.h - mh })
			}
			rects.splice(ind, 1)
		}

		p.noStroke()
		for (const r of rects) {
			r.x += 1
			r.y += 1
			r.w -= 2
			r.h -= 2
			p.fill(rcol())
			p.rect(r.x, r.y, r.w, r.h)
			p.fill(rcol())
			const bb = Math.min(r.w - 2, r.h - 2) * p.random(0.5)
			p.rect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, Math.max(0, bb))
			let ss = Math.max(r.w, r.h) * 0.05
			if (p.random(1) < 0.5) ss = Math.min(r.w, r.h) * 0.05
			const cx = r.x + r.w * 0.5
			const cy = r.y + r.h * 0.5
			p.fill(255)
			p.ellipse(cx, cy, ss, ss)
			const amp1 = 0.1
			const amp2 = 1.0
			const cc = Math.trunc(p.random(8, 12))
			const col = p.color(rcol())
			for (let j = 0; j < cc; j++) {
				const amp = p.map(j, 0, cc - 1, amp1, amp2)
				col.setAlpha(120 * (2 - amp * 2))
				p.fill(col)
				p.ellipse(cx, cy, ss * 20 * amp, ss * 20 * amp)
			}
			p.fill(255)
			p.ellipse(cx, cy, ss * 0.5, ss * 0.5)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "blando",
	})
}

new p5(sketch)
