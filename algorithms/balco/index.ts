import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const fillA = (c: string, alpha: number): void => {
		const col = p.color(c)
		col.setAlpha(alpha)
		p.fill(col)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#A5AA75")

		const k = p.max(p.width, p.height) / SPACE
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)

		const width = SPACE
		const height = SPACE
		p.rectMode(p.CENTER)

		const ss = 40
		p.fill(255, 40)
		p.noStroke()
		for (let j = 0; j <= height; j += ss) {
			for (let i = 0; i <= width; i += ss) {
				p.rect(i, j, 2, 2)
			}
		}

		const div = Math.trunc((width * 4) / ss)
		const rects: Rect[] = [{ x: 0, y: 0, w: div, h: div }]
		for (let i = 0; i < 6; i++) {
			const ind = Math.trunc(p.random(rects.length))
			const r = rects[ind]
			if (r.w <= 1 || r.h <= 1) continue
			const w1 = Math.trunc(p.random(1, r.w))
			const w2 = Math.trunc(r.w) - w1
			const h1 = Math.trunc(p.random(1, r.h))
			const h2 = Math.trunc(r.h) - h1
			rects.push({ x: r.x, y: r.y, w: w1, h: h1 })
			rects.push({ x: r.x + w1, y: r.y, w: w2, h: h1 })
			rects.push({ x: r.x + w1, y: r.y + h1, w: w2, h: h2 })
			rects.push({ x: r.x, y: r.y + h1, w: w1, h: h2 })
			rects.splice(ind, 1)
		}

		// Each block is a two-color vertical or horizontal gradient
		for (const r of rects) {
			const ww = r.w * ss
			const hh = r.h * ss
			const xx = r.x * ss + ww * 0.5
			const yy = r.y * ss + hh * 0.5
			p.fill(rcol())
			const horizontal = p.random(1) >= 0.5
			p.beginShape()
			p.fill(rcol())
			if (horizontal) {
				p.vertex(xx + ww * 0.5, yy - hh * 0.5)
				p.vertex(xx + ww * 0.5, yy + hh * 0.5)
				p.fill(rcol())
				p.vertex(xx - ww * 0.5, yy + hh * 0.5)
				p.vertex(xx - ww * 0.5, yy - hh * 0.5)
			} else {
				p.vertex(xx - ww * 0.5, yy - hh * 0.5)
				p.vertex(xx + ww * 0.5, yy - hh * 0.5)
				p.fill(rcol())
				p.vertex(xx + ww * 0.5, yy + hh * 0.5)
				p.vertex(xx - ww * 0.5, yy + hh * 0.5)
			}
			p.endShape(p.CLOSE)
		}

		// Small balconies with a highlight, a shadow and a long cast shade
		const bb = 1.5
		for (let i = 0; i < 300; i++) {
			let x = p.random(width + ss * 4)
			let y = p.random(height + ss)
			const w = ss * 0.5
			const h = ss * 2.5
			x -= x % ss
			y -= y % ss
			p.fill(rcol())
			p.rect(x, y, w, h)

			p.fill(255, 220)
			p.beginShape()
			p.vertex(x + w * 0.5, y - h * 0.5)
			p.vertex(x + w * 0.5 + bb, y - h * 0.5 + bb)
			p.vertex(x + w * 0.5 + bb, y + h * 0.5 + bb)
			p.vertex(x + w * 0.5, y + h * 0.5)
			p.endShape(p.CLOSE)

			p.fill(0, 220)
			p.beginShape()
			p.vertex(x + w * 0.5, y + h * 0.5)
			p.vertex(x + w * 0.5 + bb, y + h * 0.5 + bb)
			p.vertex(x - w * 0.5 + bb, y + h * 0.5 + bb)
			p.vertex(x - w * 0.5, y + h * 0.5)
			p.endShape(p.CLOSE)

			p.beginShape()
			fillA(rcol(), 240)
			p.vertex(x - w * 0.5, y - h * 0.5 + bb)
			p.vertex(x - w * 0.5, y + h * 0.5)
			fillA(rcol(), 100)
			p.vertex(x - w * 0.5 - w * 15, y + h * 0.5 + h)
			p.vertex(x - w * 0.5 - w * 15, y - h * 0.5 + bb + h)
			p.endShape(p.CLOSE)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "balco",
	})
}

new p5(sketch)
