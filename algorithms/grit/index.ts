import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { type Rgba, TriangleBatch } from "./triangles.ts"

type Rgb = [number, number, number]

type Rect = { x: number; y: number; w: number; h: number }

// The Processing sketch was 3250 px wide: every length is in those units
const DESIGN_SIZE = 3250

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let batch: TriangleBatch
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		batch = new TriangleBatch(p.drawingContext as WebGL2RenderingContext)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		unit = p.min(p.width, p.height) / DESIGN_SIZE
		batch.width = p.width / unit
		batch.height = p.height / unit

		const rects: Rect[] = [{ x: 0, y: 0, w: batch.width, h: batch.height }]
		const sub = p.floor(p.random(10000))
		for (let c = 0; c < sub; c++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const cw = p.floor(p.random(1, 4))
			const ch = p.floor(p.random(1, 4))
			const ww = r.w / cw
			const hh = r.h / ch
			for (let j = 0; j < ch; j++) {
				for (let i = 0; i < cw; i++) {
					rects.push({ x: r.x + ww * i, y: r.y + hh * j, w: ww, h: hh })
				}
			}
			rects.splice(ind, 1)
		}

		const det = p.random(0.02)
		const des = p.random(1000)
		for (const r of rects) {
			const xx = r.x + r.w * 0.5
			const yy = r.y + r.h * 0.5
			const m = p.min(r.w, r.h)
			const ss = p.noise(des + xx * det, des + yy * det) * m
			const base = rgba(getColor(), 255)
			batch.quad(
				[
					[r.x, r.y],
					[r.x + r.w, r.y],
					[r.x + r.w, r.y + r.h],
					[r.x, r.y + r.h],
				],
				[base, base, base, base],
			)

			if (p.random(1) < 0.5) {
				const a = rgba(getColor(), p.random(140))
				const b = rgba(getColor(), p.random(140))
				batch.quad(
					[
						[r.x, r.y],
						[r.x + r.w, r.y],
						[r.x + r.w, r.y + r.h],
						[r.x, r.y + r.h],
					],
					[a, a, b, b],
				)
			} else {
				const a = rgba(getColor(), p.random(140))
				const b = rgba(getColor(), p.random(140))
				batch.quad(
					[
						[r.x + r.w, r.y],
						[r.x + r.w, r.y + r.h],
						[r.x, r.y + r.h],
						[r.x, r.y],
					],
					[a, a, b, b],
				)
			}

			disc(xx, yy, ss * 0.5, rgba(getColor(), 255))
			arc2(xx, yy, ss, ss * 1.8, getColor(), 30, 0)
			arc2(xx, yy, ss, ss * 1.1, [0, 0, 0], 20, 0)
			arc2(xx, yy, ss, ss * 0.4, getColor(), 30, 0)

			srect(xx, yy, r.w, r.h, -m * 0.25, getColor(), 20, 0)
			srect(xx, yy, r.w, r.h, -m * 0.1, getColor(), 20, 0)
		}
		batch.flush()
	}

	// Segment count for a circle of radius r, from its size on screen
	const segments = (r: number): number =>
		p.constrain(p.ceil(r * unit * 1.5), 8, 180)

	const disc = (x: number, y: number, r: number, c: Rgba): void => {
		if (r <= 0) return
		const n = segments(r)
		const da = p.TWO_PI / n
		for (let i = 0; i < n; i++) {
			const a = da * i
			batch.triangle(
				x,
				y,
				c,
				x + Math.cos(a) * r,
				y + Math.sin(a) * r,
				c,
				x + Math.cos(a + da) * r,
				y + Math.sin(a + da) * r,
				c,
			)
		}
	}

	// Full-turn ring fading from alpha1 at diameter s1 to alpha2 at diameter s2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alpha1: number,
		alpha2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const c1 = rgba(col, alpha1)
		const c2 = rgba(col, alpha2)
		const n = segments(p.max(r1, r2))
		const da = p.TWO_PI / n
		for (let i = 0; i < n; i++) {
			const a = da * i
			const cos0 = Math.cos(a)
			const sin0 = Math.sin(a)
			const cos1 = Math.cos(a + da)
			const sin1 = Math.sin(a + da)
			batch.quad(
				[
					[x + cos0 * r1, y + sin0 * r1],
					[x + cos1 * r1, y + sin1 * r1],
					[x + cos1 * r2, y + sin1 * r2],
					[x + cos0 * r2, y + sin0 * r2],
				],
				[c1, c1, c2, c2],
			)
		}
	}

	// Four trapezoids between the cell edge and an edge offset by s
	const srect = (
		x: number,
		y: number,
		w: number,
		h: number,
		s: number,
		col: Rgb,
		alpha1: number,
		alpha2: number,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		const sw = mw + s
		const sh = mh + s
		const outer = rgba(col, alpha2)
		const inner = rgba(col, alpha1)
		const cols = [outer, outer, inner, inner]
		batch.quad(
			[
				[x - sw, y - sh],
				[x + sw, y - sh],
				[x + mw, y - mh],
				[x - mw, y - mh],
			],
			cols,
		)
		batch.quad(
			[
				[x + sw, y - sh],
				[x + sw, y + sh],
				[x + mw, y + mh],
				[x + mw, y - mh],
			],
			cols,
		)
		batch.quad(
			[
				[x + sw, y + sh],
				[x - sw, y + sh],
				[x - mw, y + mh],
				[x + mw, y + mh],
			],
			cols,
		)
		batch.quad(
			[
				[x - sw, y + sh],
				[x - sw, y - sh],
				[x - mw, y - mh],
				[x - mw, y + mh],
			],
			cols,
		)
	}

	const rgba = (c: Rgb, alpha: number): Rgba => [c[0], c[1], c[2], alpha]

	// Palette position between two neighbouring colors
	const getColor = (): Rgb => {
		const v = p.random(rgbColors.length) % rgbColors.length
		const c1 = rgbColors[p.floor(v) % rgbColors.length]
		const c2 = rgbColors[p.floor(v + 1) % rgbColors.length]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "grit",
	})
}

new p5(sketch)
