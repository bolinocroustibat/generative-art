import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { gradientQuad, midpoint } from "../../helpers/qudes.ts"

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
		const ctx = p.drawingContext as CanvasRenderingContext2D
		// Drawn in a space 960 units on the short side, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit

		p.push()
		p.scale(unit)
		p.background(rcol())
		p.noStroke()

		const rects: Rect[] = [{ x: 10, y: 10, w: width - 20, h: height - 20 }]
		const sub = 2000
		for (let i = 0; i < sub; i++) {
			let ind = p.floor(
				p.random(rects.length * 0.2, rects.length * p.random(1)) * 0.1,
			)
			if (p.random(1) < 0.8 + (i / sub) ** 0.4 * 0.8) ind = i
			const r = rects[ind]
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: mw, h: mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: mh })
			if (p.random(1) < 0.2) rects.splice(ind, 1)

			if (p.random(1) < 0.6) {
				const p1 = { x: p.lerp(r.x, r.x + r.w, p.random(0.1, 0.9)), y: r.y }
				const p2 = {
					x: r.x + r.w,
					y: p.lerp(r.y, r.y + r.h, p.random(0.1, 0.9)),
				}
				const p3 = {
					x: p.lerp(r.x, r.x + r.w, p.random(0.1, 0.9)),
					y: r.y + r.h,
				}
				const p4 = { x: r.x, y: p.lerp(r.y, r.y + r.h, p.random(0.1, 0.9)) }

				// Soft drop shadow
				const dx = p.random(1.8)
				const dy = p.random(1.8)
				p.fill(0, p.random(40))
				p.quad(
					p1.x + dx,
					p1.y + dy,
					p2.x + dx,
					p2.y + dy,
					p3.x + dx,
					p3.y + dy,
					p4.x + dx,
					p4.y + dy,
				)

				let c1 = rcol()
				const c2 = rcol()
				if (p.random(1) < 0.7) c1 = c2
				const across = p.random(1) < 0.5
				// Gradient runs left to right, or top to bottom
				if (across) {
					gradientQuad(
						ctx,
						[p1, p2, p3, p4],
						midpoint(p1, p4),
						midpoint(p2, p3),
						c1,
						c2,
					)
				} else {
					gradientQuad(
						ctx,
						[p1, p2, p3, p4],
						midpoint(p1, p2),
						midpoint(p3, p4),
						c1,
						c2,
					)
				}
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "qqqudes",
	})
}

new p5(sketch)
