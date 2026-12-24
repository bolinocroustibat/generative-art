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

	const rcol = (alpha = 255): p5.Color => {
		const c = p.color(colors[p.floor(p.random(colors.length))])
		c.setAlpha(alpha)
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(240)

		// Pixel offsets are given for a 960 px canvas
		const unit = p.min(p.width, p.height) / 960

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		for (let i = 0; i < 200; i++) {
			const ind = p.floor(
				p.random(rects.length * p.random(0.5, 1) * p.random(0.01)),
			)
			const r = rects[ind]
			r.x += p.random(-10, 10) * p.random(1) * unit
			r.y += p.random(-10, 10) * p.random(1) * unit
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

		const off = 2 * unit
		p.noStroke()
		for (const r of rects) {
			const cx = r.x + r.w * 0.5
			const cy = r.y + r.h * 0.5
			const ss = p.min(r.w, r.h) * 0.12
			p.fill(0, 140)
			p.rect(r.x + off, r.y + off, r.w, r.h)
			p.fill(rcol(250))
			p.rect(r.x, r.y, r.w, r.h)
			p.fill(0, 80)
			p.ellipse(cx + off, cy + off, ss * 5, ss * 5)
			p.fill(rcol(250))
			p.ellipse(cx, cy, ss * 5, ss * 5)
			p.fill(rcol())
			p.ellipse(cx, cy, ss * 0.4, ss * 0.4)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "grillo",
	})
}

new p5(sketch)
