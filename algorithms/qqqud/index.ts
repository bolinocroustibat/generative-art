import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { gradientQuad, midpoint, rgba } from "../../helpers/qudes.ts"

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

		const rects: Rect[] = [{ x: 10, y: 10, w: width - 20, h: height - 20 }]
		const sub = 40
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(rects.length * p.random(0.5, 1))
			const r = rects[i]
			const mw = r.w * p.random(0.4, 0.6)
			const mh = r.h * p.random(0.4, 0.6)
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
			rects.splice(i, 1)
			if (i > 2) rects.splice(ind, 1)
		}

		p.noStroke()
		for (let i = 0; i < sub; i++) {
			const r = rects[i]
			rcol()
			const p1 = {
				x: p.lerp(r.x + 1, r.x + r.w - 1, p.random(0.1, 0.9)),
				y: r.y + 1,
			}
			const p2 = {
				x: r.x + r.w - 1,
				y: p.lerp(r.y + 1, r.y + r.h - 1, p.random(0.1, 0.9)),
			}
			const p3 = {
				x: p.lerp(r.x + 1, r.x + r.w - 1, p.random(0.1, 0.9)),
				y: r.y + r.h - 1,
			}
			const p4 = {
				x: r.x + 1,
				y: p.lerp(r.y + 1, r.y + r.h - 1, p.random(0.1, 0.9)),
			}

			let sp1 = p1
			let sp2 = p3
			if (p.random(1) < 0.5) {
				sp1 = p2
				sp2 = p4
			}
			const ang =
				Math.atan2(sp2.y - sp1.y, sp2.x - sp1.x) +
				p.HALF_PI * (p.random(1) < 0.5 ? -1 : 1)
			const dx = Math.cos(ang) * 400
			const dy = Math.sin(ang) * 400

			// Shadow cast from the diagonal, fading out over 400 units
			const shadowStart = rgba(p, rcol(), 220)
			const shadowEnd = rgba(p, rcol(), 0)
			const mid = midpoint(sp1, sp2)
			gradientQuad(
				ctx,
				[
					sp1,
					sp2,
					{ x: sp2.x + dx, y: sp2.y + dy },
					{ x: sp1.x + dx, y: sp1.y + dy },
				],
				mid,
				{ x: mid.x + dx, y: mid.y + dy },
				shadowStart,
				shadowEnd,
			)

			const c1 = rcol()
			const c2 = rcol()
			gradientQuad(
				ctx,
				[p1, p2, p3, p4],
				midpoint(p1, p2),
				midpoint(p3, p4),
				c1,
				c2,
			)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "qqqud",
	})
}

new p5(sketch)
