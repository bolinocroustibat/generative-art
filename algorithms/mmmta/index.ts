import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteRgb, type Rgb, toRgb } from "../../helpers/rgbPalette.ts"

// Drawn in a 960 x 960 space, stretched to the canvas
const SIZE = 960

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		rgb = toRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	// Polygon through a sparse random subset of points on a circle
	const cir = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const res = Math.trunc(r * Math.PI * 0.8)
		const da = p.TWO_PI / res
		const id = p.random(p.TWO_PI)
		const corners: [number, number][] = []
		for (let i = 0; i < res; i++) {
			if (p.random(1) < 0.1) {
				const a = da * i + id
				corners.push([x + Math.cos(a) * r, y + Math.sin(a) * r])
			}
		}
		if (corners.length < 3) return
		p.beginShape()
		for (const [cx, cy] of corners) p.vertex(cx, cy)
		p.endShape(p.CLOSE)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(255)
		p.scale(p.width / SIZE, p.height / SIZE)

		const bb = 60
		const rects: Rect[] = [{ x: bb, y: bb, w: SIZE - bb * 2, h: SIZE - bb * 2 }]
		for (let i = 0; i < 40; i++) {
			const ind = Math.trunc(p.random(rects.length))
			const r = rects[ind]
			if (p.random(1) < 0.5) {
				const ww = r.w * p.random(0.25, 0.75)
				rects.push({ x: r.x, y: r.y, w: ww, h: r.h })
				rects.push({ x: r.x + ww, y: r.y, w: r.w - ww, h: r.h })
			} else {
				const hh = r.h * p.random(0.25, 0.75)
				rects.push({ x: r.x, y: r.y, w: r.w, h: hh })
				rects.push({ x: r.x, y: r.y + hh, w: r.w, h: r.h - hh })
			}
			rects.splice(ind, 1)
		}

		p.noStroke()
		for (const r of rects) {
			const c = paletteRgb(rgb, p.random(rgb.length), 0.9)
			p.fill(c[0], c[1], c[2], 220)
			cir(r.x + r.w * 0.5, r.y + r.h * 0.5, Math.min(r.w, r.h) * 0.8)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mmmta",
	})
}

new p5(sketch)
