import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled with the canvas height. The flat plane
// sits 200 units in front of a camera 831 units away, seen with a 90 degree
// field of view, which amounts to a uniform 0.76 zoom.
const SPACE = 960
const ZOOM = SPACE / 2 / (SPACE / 2 / Math.tan(Math.PI / 6) - 200)

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		p.push()
		p.translate(p.width * 0.5, p.height * 0.5)
		p.scale((ZOOM * p.height) / SPACE)

		const rects: Rect[] = [{ x: 0, y: 0, w: SPACE * 2.8, h: SPACE * 2.8 }]
		for (let i = 0; i < 16; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			rects.push({ x: r.x, y: r.y - r.h * 0.25, w: r.w, h: r.h * 0.5 })
			rects.push({ x: r.x, y: r.y + r.h * 0.25, w: r.w, h: r.h * 0.5 })
			rects.splice(ind, 1)
		}

		for (let i = 0; i < 320; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			const m1 = p.random(0.2, 0.8)
			const m2 = 1 - m1
			rects.push({
				x: r.x - r.w * 0.5 + r.w * m1 * 0.5,
				y: r.y,
				w: r.w * m1,
				h: r.h,
			})
			rects.push({
				x: r.x + r.w * 0.5 - r.w * m2 * 0.5,
				y: r.y,
				w: r.w * m2,
				h: r.h,
			})
			rects.splice(ind, 1)
		}

		for (let i = 0; i < 40000; i++) {
			const ind = p.floor(p.random(rects.length * p.random(0.6, 1)))
			const r = rects[ind]
			if (r.w < 4 || r.h < 4) continue
			const w = r.w * 0.5
			const h = r.h * 0.5
			rects.push({ x: r.x - r.w * 0.25, y: r.y - r.h * 0.25, w, h })
			rects.push({ x: r.x + r.w * 0.25, y: r.y - r.h * 0.25, w, h })
			rects.push({ x: r.x + r.w * 0.25, y: r.y + r.h * 0.25, w, h })
			rects.push({ x: r.x - r.w * 0.25, y: r.y + r.h * 0.25, w, h })
			rects.splice(ind, 1)
		}

		const dc = p.random(colors.length)
		for (const r of rects) {
			const area = Math.log(1 + r.w * r.h * 0.0082)
			fillRect(r.x, r.y, r.w - 2, r.h - 2, getColor(dc + area + p.random(1.4)))
			const bb = p.min(r.w, r.h) * 0.1
			dricula(
				r.x,
				r.y,
				r.w - bb,
				r.h - bb,
				p.floor(p.random(8, 20)),
				rcol(),
				rcol(),
			)
		}
		p.pop()
	}

	// A rect centered on (x, y).
	const fillRect = (
		x: number,
		y: number,
		w: number,
		h: number,
		color: string,
	): void => {
		if (w <= 0 || h <= 0) return
		ctx.fillStyle = color
		ctx.fillRect(x - w * 0.5, y - h * 0.5, w, h)
	}

	// A checkerboard of small squares across the rect.
	const dricula = (
		x: number,
		y: number,
		w: number,
		h: number,
		s: number,
		c1: string,
		c2: string,
	): void => {
		const cw = p.floor(w / s + 1)
		const ch = p.floor(h / s + 1)
		const ww = w / cw
		const hh = h / ch
		for (let j = 0; j <= ch; j++) {
			for (let i = 0; i <= cw; i++) {
				fillRect(
					x + ww * i - w * 0.5,
					y + hh * j - h * 0.5,
					ww * 0.2,
					hh * 0.2,
					(i + j) % 2 === 0 ? c2 : c1,
				)
			}
		}
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const getColor = (value: number): string => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, v % 1).toString()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "buibui003",
	})
}

new p5(sketch)
