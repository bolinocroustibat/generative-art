import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { createWarp, rgba } from "../../helpers/qudes.ts"

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	const warp = createWarp(p, 48)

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
		warp.reset()
		// Drawn in a space 960 units on the short side, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit

		p.push()
		p.scale(unit)
		p.background(255)

		// Checkerboard of warped black and white discs with a colored dot
		const cc = p.floor(p.random(120, 180) * 0.15)
		const ww = width / cc
		const hh = height / cc
		p.noStroke()
		for (let j = -5; j < cc + 5; j++) {
			for (let i = -5; i < cc + 5; i++) {
				p.fill((i + j) % 2 === 0 ? 0 : 255)
				warp.circle(i * ww, j * hh, p.min(ww, hh) * 0.98)
				p.fill(rcol())
				warp.circle(i * ww, j * hh, p.min(ww, hh) * 0.28)
				if (p.random(1) < 0.9) continue
				p.fill(rcol())
				warp.vrect(i * ww, j * hh, ww * 0.98, hh * 0.98)
			}
		}

		// Random quadtree, one target of discs and squares per cell
		const rects: Rect[] = [
			{ x: width * 0.5, y: height * 0.5, w: width, h: height },
		]
		const sub = p.floor(p.random(200))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const w1 = r.w * 0.5
			const w2 = r.w - w1
			const h1 = r.h * 0.5
			const h2 = r.h - h1
			rects.push({
				x: r.x - r.w * 0.5 + w1 * 0.5,
				y: r.y - r.h * 0.5 + h1 * 0.5,
				w: w1,
				h: h1,
			})
			rects.push({
				x: r.x + r.w * 0.5 - w2 * 0.5,
				y: r.y - r.h * 0.5 + h1 * 0.5,
				w: w2,
				h: h1,
			})
			rects.push({
				x: r.x + r.w * 0.5 - w2 * 0.5,
				y: r.y + r.h * 0.5 - h2 * 0.5,
				w: w2,
				h: h2,
			})
			rects.push({
				x: r.x - r.w * 0.5 + w1 * 0.5,
				y: r.y + r.h * 0.5 - h2 * 0.5,
				w: w1,
				h: h2,
			})
			rects.splice(ind, 1)
		}

		for (const r of rects) {
			p.stroke(rgba(p, rcol(), 24))
			p.fill(rcol())
			warp.circle(r.x, r.y, p.min(r.w, r.h) * 0.8)
			p.fill(rcol())
			p.random(1)
			warp.vrect(r.x, r.y, r.w * 0.5, r.h * 0.5)
			p.fill(rcol())
			warp.circle(r.x, r.y, p.min(r.w, r.h) * 0.49)
			p.fill(rcol())
			if (p.random(1) < 0.1) warp.vrect(r.x, r.y, r.w * 0.1, r.h * 0.1)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "razones",
	})
}

new p5(sketch)
