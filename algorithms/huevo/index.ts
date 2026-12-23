import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

type Rect = { x: number; y: number; w: number; h: number }

type Circle = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]

		const sub = p.floor(p.random(50) * p.random(1))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const nw = r.w / 2
			const nh = r.h / 2
			rects.push({ x: r.x, y: r.y, w: nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y, w: r.w - nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y + nh, w: r.w - nw, h: r.h - nh })
			rects.push({ x: r.x, y: r.y + nh, w: nw, h: r.h - nh })
			rects.splice(ind, 1)
		}

		for (const r of rects) {
			p.stroke(0, 8)
			fillRgb(rcol())
			p.rect(r.x, r.y, r.w, r.h)

			// Each circle splits into two tangent circles inside it
			const ss = p.min(r.w, r.h) * 0.9
			const center: Circle = { x: r.x + r.w * 0.5, y: r.y + r.h * 0.5, s: ss }
			const active: Circle[] = [center]
			const circles: Circle[] = [center]
			const div = p.floor(p.random(20))
			for (let j = 0; j < div; j++) {
				const ind = p.floor(p.random(active.length))
				const c = active[ind]
				const ns1 = c.s * p.random(0.2, 0.8)
				const ns2 = c.s - ns1
				const d1 = (ns1 - c.s) * 0.5
				const d2 = (c.s - ns2) * -0.5
				const a1 = p.random(p.TAU)
				const a2 = a1 + p.PI
				const c1 = {
					x: c.x + p.cos(a1) * d1,
					y: c.y + p.sin(a1) * d1,
					s: ns1,
				}
				const c2 = {
					x: c.x + p.cos(a2) * d2,
					y: c.y + p.sin(a2) * d2,
					s: ns2,
				}
				active.push(c1, c2)
				circles.push(c1, c2)
				active.splice(ind, 1)
			}

			p.noStroke()
			for (const c of circles) {
				arc2(c.x, c.y, c.s, c.s * 1.2, [0, 0, 0], 30, 0)
				arc2(c.x, c.y, c.s, c.s * 1.08, [0, 0, 0], 10, 0)
				fillRgb(rcol())
				p.ellipse(c.x, c.y, c.s, c.s)
				arc2(c.x, c.y, c.s, c.s * 0.2, rcol(), 80, 0)
			}

			// Vertical fade: top edge in one color, bottom edge in another
			const top = rcol()
			const topAlpha = p.random(120)
			const bottom = rcol()
			const bottomAlpha = p.random(120)
			const gradient = ctx.createLinearGradient(0, r.y, 0, r.y + r.h)
			gradient.addColorStop(0, rgba(top, topAlpha))
			gradient.addColorStop(1, rgba(bottom, bottomAlpha))
			ctx.fillStyle = gradient
			ctx.fillRect(r.x, r.y, r.w, r.h)

			const cw = p.floor(p.random(2, 10))
			const ch = p.floor(p.random(2, 10))
			let bb = p.floor(p.min(r.w / cw, r.h / ch) * p.random(0.02, 0.06))
			bb = p.max(bb, 1)
			const dw = (r.w - bb) / cw
			const dh = (r.h - bb) / ch
			fillRgb(rcol())
			for (let k = 0; k <= cw; k++) {
				p.rect(r.x + k * dw, r.y, bb, r.h)
			}
			for (let k = 0; k <= ch; k++) {
				p.rect(r.x, r.y + k * dh, r.w, bb)
			}
		}

		const span = p.min(p.width, p.height)
		p.noFill()
		p.strokeWeight(1)
		for (let i = 0; i < 1000; i++) {
			const xx = p.random(p.width)
			const yy = p.random(p.height)
			const ss = span * p.random(0.012)
			const a1 = p.random(p.TAU)
			const a2 = a1 + p.random(p.HALF_PI)
			p.stroke(0, p.random(20))
			p.arc(xx + 1, yy + 1, ss, ss, a1, a2)
			const col = rcol()
			p.stroke(col[0], col[1], col[2], p.random(240))
			p.arc(xx, yy, ss, ss, a1, a2)
		}
	}

	// Ring between diameters s1 and s2, fading from alpha alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, alp1))
		gradient.addColorStop(1, rgba(col, alp2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, 0, p.TAU)
		ctx.arc(x, y, r1, p.TAU, 0, true)
		ctx.fill()
	}

	const fillRgb = (col: Rgb): void => {
		p.fill(col[0], col[1], col[2])
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return colors[p.floor(p.random(colors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "huevo",
	})
}

new p5(sketch)
