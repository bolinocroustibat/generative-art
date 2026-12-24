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
		// WEBGL for Processing's per-vertex fills
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// Nested rectangles with a pyramid shading, then trails of small rectangles
	// sliding across the canvas through the palette
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		getColor(p.random(colors.length))
		p.background(0)
		p.rectMode(p.CENTER)

		// The original's subdivision count was 0: a single rectangle covers the canvas
		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]

		for (const r of rects) {
			p.stroke(0, 4)
			p.fill(getColor(p.random(colors.length)))
			const cx = r.x + r.w * 0.5
			const cy = r.y + r.h * 0.5
			const sub = p.floor(p.random(1, 80))
			const ic = p.random(colors.length)
			p.random(0.05)
			const dc = p.random(colors.length * 2)
			const exp = p.random(0.5, 1)
			for (let j = 0; j < sub; j++) {
				const sca = 1 - (j / sub) ** exp
				p.fill(getColor(dc * j + ic))
				p.rect(cx, cy, r.w * sca, r.h * sca)
			}
			p.noStroke()
			const corners: [
				number,
				number,
				number,
				number,
				number,
				number,
				number,
			][] = [
				[90, 0, r.x, r.y + r.h, r.x + r.w, r.y + r.h, 0],
				[50, 10, r.x + r.w, r.y, r.x + r.w, r.y + r.h, 10],
				[60, 0, r.x, r.y, r.x, r.y + r.h, 0],
				[30, 0, r.x, r.y, r.x + r.w, r.y, 0],
			]
			for (const [a0, a1, x1, y1, x2, y2, a2] of corners) {
				p.beginShape()
				p.fill(0, a0)
				p.vertex(cx, cy)
				p.fill(0, a1)
				p.vertex(x1, y1)
				p.fill(0, a2)
				p.vertex(x2, y2)
				p.endShape(p.CLOSE)
			}
		}

		p.stroke(0, 4)
		for (const r of rects) {
			const ms = p.random(0.05, 0.5)
			const cc = p.floor(p.random(10, 30))
			for (let j = 0; j < cc; j++) {
				const sub = p.floor(p.random(20, p.random(20, 220)))
				p.random(1, 50)
				const ic = p.random(colors.length)
				const dc = 3 + p.random(0.03)

				const w1 = p.random(ms * 0.05, ms)
				const w2 = p.random(ms * 0.05, ms)
				const h1 = p.random(ms * 0.05, ms)
				const h2 = p.random(ms * 0.05, ms)
				const x1 = r.x + r.w * p.random(p.random(0.5), p.random(0.5, 1))
				const x2 = r.x + r.w * p.random(p.random(0.5), p.random(0.5, 1))
				const y1 = r.y + r.h * p.random(p.random(0.5), p.random(0.5, 1))
				const y2 = r.y + r.h * p.random(p.random(0.5), p.random(0.5, 1))

				for (let i = 0; i < sub; i++) {
					const ww = r.w * p.map(i, 0, sub - 1, w1, w2)
					const hh = r.h * p.map(i, 0, sub - 1, h1, h2)
					const xx = p.map(i, 0, sub - 1, x1, x2)
					const yy = p.map(i, 0, sub - 1, y1, y2)
					p.fill(getColor(dc * i + ic))
					p.rect(xx, yy, ww, hh)
				}
			}
		}
		p.pop()
	}

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "remove",
	})
}

new p5(sketch)
