import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a space 960 units across its shorter side, scaled to the canvas
const SPACE = 960
const SUBS = [0.25, 0.33333, 0.5, 0.66666, 0.75]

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

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[Math.floor(v) % colors.length])
		const c2 = p.color(colors[Math.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 0.2)
	}

	const rgba = (c: p5.Color, alpha: number): string =>
		`rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`

	// Band fading from (x1, y1) to (x2, y2), filling the axis-aligned rect
	const fade = (
		col: p5.Color,
		alpha: number,
		x: number,
		y: number,
		w: number,
		h: number,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
	): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const gradient = ctx.createLinearGradient(x1, y1, x2, y2)
		gradient.addColorStop(0, rgba(col, alpha))
		gradient.addColorStop(1, rgba(col, 0))
		ctx.fillStyle = gradient
		ctx.fillRect(x, y, w, h)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const k = p.min(p.width, p.height) / SPACE
		const W = p.width / k
		const H = p.height / k

		p.push()
		p.scale(k)
		p.background(240)

		const rects: Rect[] = [{ x: 0, y: 0, w: W, h: H }]
		for (let i = 0; i < 60; i++) {
			const upper = rects.length * p.random(1)
			const ind = p.floor(p.random(rects.length * 0.2, upper) * 0.1)
			const r = rects[ind]
			const mw = r.w * SUBS[p.floor(p.random(SUBS.length))]
			const mh = r.h * SUBS[p.floor(p.random(SUBS.length))]
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
		}

		const detCol = p.random(0.002, 0.003) * 0.12
		p.noStroke()
		for (let l = 0; l < 4; l++) {
			for (const r of rects) {
				p.random(255 * p.random(1), 255)
				p.random(0.5, 1)
				const c = getColor(
					p.noise(r.x * detCol, r.y * detCol, l * 0.1) * colors.length * 2,
				)
				c.setAlpha(20)
				p.fill(c)
				p.rect(r.x, r.y, r.w, r.h)
				r.x += 8
				r.y += 8
				r.w -= 16
				r.h -= 16

				p.fill(p.random(1) < 0.5 ? 0 : 255, 200)
				if (p.random(1) < 0.1) p.rect(r.x, r.y, r.w * 0.1, r.h)
				if (p.random(1) < 0.1) p.rect(r.x, r.y, r.w, r.h * 0.1)
				if (p.random(1) < 0.1) p.rect(r.x + r.w * 0.9, r.y, r.w * 0.1, r.h)
				if (p.random(1) < 0.1) p.rect(r.x, r.y + r.h * 0.9, r.w, r.h * 0.1)
				if (p.random(1) < 0.01) {
					const cc = p.floor(p.random(4, 11) * p.random(0.5, 1.8))
					const amp = p.random(0.1, 0.9)
					if (r.w > r.h) {
						const ss = r.w / cc
						for (let j = 0; j < cc; j++)
							p.rect(r.x + ss * j, r.y, ss * amp, r.h)
					} else {
						const ss = r.h / cc
						for (let j = 0; j < cc; j++)
							p.rect(r.x, r.y + ss * j, r.w, ss * amp)
					}
				}

				// Shadows fading away from one or more sides
				const col = rcol()
				const shw = p.floor(p.random(4))
				const alp = p.random(200)
				const ss = p.random(20, 180)
				if (shw === 0 || p.random(1) < 0.1) {
					fade(col, alp, r.x, r.y - ss, r.w, ss, 0, r.y, 0, r.y - ss)
				}
				if (shw === 1 || p.random(1) < 0.1) {
					fade(
						col,
						alp,
						r.x + r.w,
						r.y,
						ss,
						r.h,
						r.x + r.w,
						0,
						r.x + r.w + ss,
						0,
					)
				}
				if (shw === 2 || p.random(1) < 0.1) {
					fade(
						col,
						alp,
						r.x,
						r.y + r.h,
						r.w,
						ss,
						0,
						r.y + r.h,
						0,
						r.y + r.h + ss,
					)
				}
				if (shw === 3 || p.random(1) < 0.1) {
					fade(col, alp, r.x - ss, r.y, ss, r.h, r.x, 0, r.x - ss, 0)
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
		algorithmName: "lasser",
	})
}

new p5(sketch)
