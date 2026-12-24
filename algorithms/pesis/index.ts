import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	// The original was 960 x 960
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)
	const getColor = (): p5.Color =>
		getInterpolatedColor(p, colors, p.random(colors.length))

	const rgba = (c: p5.Color, alpha: number): string =>
		`rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		unit = p.min(p.width, p.height) / 960

		const border = 10 * unit
		const rects: Rect[] = [
			{
				x: border,
				y: border,
				w: p.width - border * 2,
				h: p.height - border * 2,
			},
		]

		const sub = p.floor(p.random(4, 80))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const mw = p.random(0.2, 0.8)
			const mh = p.random(0.2, 0.8)
			if (r.w < 40 * unit || r.h < 40 * unit) continue
			rects.push({ x: r.x, y: r.y, w: r.w * mw, h: r.h * mh })
			rects.push({ x: r.x + r.w * mw, y: r.y, w: r.w * (1 - mw), h: r.h * mh })
			rects.push({
				x: r.x + r.w * mw,
				y: r.y + r.h * mh,
				w: r.w * (1 - mw),
				h: r.h * (1 - mh),
			})
			rects.push({ x: r.x, y: r.y + r.h * mh, w: r.w * mw, h: r.h * (1 - mh) })
			rects.splice(ind, 1)
		}

		const shadow = unit
		p.noStroke()
		for (const r of rects) {
			const xx = r.x + 0.5 * unit
			const yy = r.y + 0.5 * unit
			const ww = r.w - unit
			const hh = r.h - unit
			p.fill(getColor())
			rectb(xx, yy, ww, hh, 3 * unit)

			p.fill(getColor())
			if (p.random(1) < 0.8) rectToTri(xx, yy, ww, hh, p.floor(p.random(4)))
			if (p.random(1) < 0.1) {
				const rw = ww * p.random(0.08, 0.4)
				const rh = hh * p.random(0.4, 0.6)
				const rx = xx + p.random(ww * 0.1, ww * 0.9 - rw)
				const ry = yy + p.random(hh * 0.1, hh * 0.9 - rh)
				const ramp = p.random(0.6, 0.9)
				const sep = p.floor(p.random(1, p.random(1, p.random(12))))
				const nh = rh / sep
				const col = rcol()
				for (let j = 0; j < sep; j++) {
					p.fill(0, 40)
					p.rect(rx + shadow, ry + shadow + nh * j, rw, nh * ramp)
					p.fill(col)
					p.rect(rx, ry + nh * j, rw, nh * ramp)
				}
			}

			if (p.random(1) < 0.2) {
				const cs = p.min(ww, hh) * p.random(p.random(0.4, 0.8))
				const cx = p.random(xx + cs * 0.6, xx + ww - cs * 0.6)
				const cy = p.random(yy + cs * 0.6, yy + hh - cs * 0.6)
				p.fill(0, 40)
				p.ellipse(cx + shadow, cy + shadow, cs, cs)
				p.fill(rcol())
				p.ellipse(cx, cy, cs, cs)
			}

			const v1 = rcol()
			const va1 = p.random(30)
			const v2 = rcol()
			const va2 = p.random(30)
			gradient(xx, yy, ww, hh, v1, va1, v2, va2, true)
			const h1 = rcol()
			const ha1 = p.random(30)
			const h2 = rcol()
			const ha2 = p.random(30)
			gradient(xx, yy, ww, hh, h1, ha1, h2, ha2, false)

			const cc = p.floor(p.random(8, 18))
			gridDots(xx, yy, ww, hh, p.min(ww, hh) / cc)
		}
	}

	// gradV and gradH: two vertices per color, so the fill is a linear gradient
	const gradient = (
		x: number,
		y: number,
		w: number,
		h: number,
		c1: p5.Color,
		a1: number,
		c2: p5.Color,
		a2: number,
		vertical: boolean,
	): void => {
		const g = vertical
			? ctx.createLinearGradient(x, y, x, y + h)
			: ctx.createLinearGradient(x, y, x + w, y)
		g.addColorStop(0, rgba(c1, a1))
		g.addColorStop(1, rgba(c2, a2))
		ctx.fillStyle = g
		ctx.fillRect(x, y, w, h)
	}

	const gridDots = (
		x: number,
		y: number,
		w: number,
		h: number,
		sep: number,
	): void => {
		const cw = p.floor(w / sep)
		const ch = p.floor(h / sep)
		const dw = (w - sep * (cw - 1)) * 0.5
		const dh = (h - sep * (ch - 1)) * 0.5
		const amp = p.random(0.2, 0.4)
		const det = p.random(0.01) / unit
		const des = p.random(10000)
		for (let j = 0; j < ch - 1; j++) {
			for (let i = 0; i < cw - 1; i++) {
				const xx = dw + x + (i + 0.5) * sep
				const yy = dh + y + (j + 0.5) * sep
				const ss =
					(0.9 + p.noise(des + xx * det, des + yy * det) * 1.2) * sep * amp
				p.fill(255, 40)
				p.ellipse(xx, yy, ss, ss)
				p.fill(0, 120)
				p.ellipse(xx, yy, sep * amp * 0.9, sep * amp * 0.9)
				p.ellipse(xx, yy, sep * amp * 0.7, sep * amp * 0.7)
			}
		}
	}

	const rectb = (
		x: number,
		y: number,
		w: number,
		h: number,
		b: number,
	): void => {
		p.beginShape()
		p.vertex(x, y + b)
		p.vertex(x + b, y)
		p.vertex(x + w - b, y)
		p.vertex(x + w, y + b)
		p.vertex(x + w, y + h - b)
		p.vertex(x + w - b, y + h)
		p.vertex(x + b, y + h)
		p.vertex(x, y + h - b)
		p.endShape(p.CLOSE)
	}

	const rectToTri = (
		x: number,
		y: number,
		w: number,
		h: number,
		dir: number,
	): void => {
		if (dir === 0) p.triangle(x, y, x + w, y, x + w * 0.5, y + h)
		if (dir === 1) p.triangle(x + w, y, x + w, y + h, x, y + h * 0.5)
		if (dir === 2) p.triangle(x, y + h, x + w, y + h, x + w * 0.5, y)
		if (dir === 3) p.triangle(x, y, x, y + h, x + w, y + h * 0.5)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pesis",
	})
}

new p5(sketch)
