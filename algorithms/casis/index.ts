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
		p.background(0)
		p.noFill()

		// Drawn in a 960 px high space, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit
		p.push()
		p.scale(unit)

		const rects: Rect[] = [{ x: 0, y: 0, w: width, h: height }]
		const sub = p.floor(p.random(0.2, 1) * 2000 * p.random(0.5, 1))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(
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
		p.rectMode(p.CENTER)
		for (const r of rects) {
			if (p.random(1) > 0.92) continue
			p.fill(0, 40)
			p.rect(
				r.x + p.random(-10, 10) * p.random(0.5, 1),
				r.y + p.random(-10, 10) * p.random(0.5, 1),
				r.w,
				r.h,
			)
			p.fill(rcol())
			p.rect(r.x, r.y, r.w, r.h)

			const cw = p.floor(p.random(2, 5))
			const ch = p.floor(p.random(5, 20))
			const dw = r.w / (cw + 2)
			const dh = r.h / (ch + 2)
			const ww = r.w * p.random(0.1, 0.2) * 0.4
			const hh = r.w * p.random(0.1, 0.2) * 0.4
			const dx = p.random(-4, 4)
			const dy = p.random(-4, 4)
			for (let k = 0; k <= ch; k++) {
				for (let j = 0; j <= cw; j++) {
					const xx = r.x + (j + 0.5) * dw
					const yy = r.y + (k + 0.5) * dh
					p.fill(0, 10)
					p.rect(xx + dx, yy + dy, ww, hh)
					p.fill(0)
					p.rect(xx, yy, ww, hh)
				}
			}

			p.fill(rcol())
			const h = r.w * p.random(0.05, 0.15) * 0.1
			const s = h * p.random(-1, 1)
			p.beginShape()
			p.vertex(r.x - r.w * 0.5 - 1, r.y - r.h * 0.5)
			p.vertex(r.x + r.w * 0.5 + 1, r.y - r.h * 0.5)
			p.vertex(r.x + r.w * 0.5 + s + 1, r.y - r.h * 0.5 + h)
			p.vertex(r.x - r.w * 0.5 + s - 1, r.y - r.h * 0.5 + h)
			p.endShape(p.CLOSE)
		}
		p.rectMode(p.CORNER)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "casis",
	})
}

new p5(sketch)
