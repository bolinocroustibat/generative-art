import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960; everything is drawn in those units and scaled to the canvas
const REF = 960
// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 60

type Rgb = [number, number, number]
type Circle = [number, number, number]
type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	const rgbCache = new Map<string, Rgb>()
	let unit = 1
	let W = REF
	let H = REF
	let steps: Generator<void, void, void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// The panels are drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (!steps) return
		const start = performance.now()
		p.scale(unit)
		while (performance.now() - start < FRAME_BUDGET) {
			if (steps.next().done) {
				steps = null
				p.noLoop()
				ctx.canvas.dataset.done = "true"
				break
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)
		unit = p.min(p.width, p.height) / REF
		W = p.width / unit
		H = p.height / unit
		p.strokeWeight(1)
		steps = scene()
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	function* scene(): Generator<void, void, void> {
		const sep = 120
		const gri = 15

		const rects: Rect[] = [{ x: 0, y: 0, w: W, h: H }]
		const sub = p.floor(p.random(500) * p.random(1))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			if (sep * 2 >= r.w || sep * 2 >= r.h) continue
			const nw = p.floor(p.random(1, r.w / sep - 1)) * sep
			const nh = p.floor(p.random(1, r.h / sep - 1)) * sep
			rects.push({ x: r.x, y: r.y, w: nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y, w: r.w - nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y + nh, w: r.w - nw, h: r.h - nh })
			rects.push({ x: r.x, y: r.y + nh, w: nw, h: r.h - nh })
			rects.splice(ind, 1)
		}

		for (const r of rects) {
			p.stroke(0, 8)
			p.fill(rcol())
			p.rect(r.x, r.y, r.w, r.h)

			// Grid lines
			const alp = p.random(80) * p.random(1)
			for (let gx = 0; gx < r.w; gx += gri) {
				strokeA(rcol(), alp)
				p.line(r.x + gx, r.y, r.x + gx, r.y + r.h)
			}
			for (let gy = 0; gy < r.h; gy += gri) {
				strokeA(rcol(), alp)
				p.line(r.x, r.y + gy, r.x + r.w, r.y + gy)
			}
			yield

			// Wind field
			const det1 = p.random(0.01)
			const des1 = p.random(1000)
			const det2 = p.random(0.01)
			const des2 = p.random(1000)
			for (let gy = -gri; gy < r.h + gri; gy += gri * 0.25) {
				for (let gx = -gri; gx < r.w + gri; gx += gri * 0.25) {
					const xx = r.x + gx + gri * 0.5
					const yy = r.y + gy + gri * 0.5
					const an = p.noise(des1 + xx * det1, des1 + yy * det1) * p.TWO_PI * 2
					const dd = p.noise(des2 + xx * det2, des2 + yy * det2) * gri
					const x1 = p.constrain(xx, r.x, r.x + r.w)
					const y1 = p.constrain(yy, r.y, r.y + r.h)
					const x2 = p.constrain(xx + p.cos(an) * dd, r.x, r.x + r.w)
					const y2 = p.constrain(yy + p.sin(an) * dd, r.y, r.y + r.h)
					strokeA(rcol(), p.random(120) * p.random(0.2, 1))
					p.line(x1, y1, x2, y2)
				}
				yield
			}

			const vol = (r.w * r.h) / gri

			p.noStroke()
			for (let j = 0; j < vol * 0.04; j++) {
				const ss = p.random(2)
				const xx = r.x + p.random(ss * 0.5, r.w - ss * 0.5)
				const yy = r.y + p.random(ss * 0.5, r.h - ss * 0.5)
				fillA(rcol(), p.random(200))
				p.ellipse(xx, yy, ss, ss)
			}

			let ccc = p.floor(vol * p.random(0.1))
			for (let j = 0; j < ccc; j++) {
				const xx = r.x + p.floor(p.random(r.w / gri)) * gri
				const yy = r.y + p.floor(p.random(r.h / gri)) * gri
				fillA(rcol(), p.random(250) * p.random(1))
				p.rect(xx + 2, yy + 2, gri - 3, gri - 3)
			}

			ccc = p.floor(vol * p.random(0.1))
			for (let j = 0; j < ccc; j++) {
				const xx = r.x + p.floor(p.random(1, r.w / gri)) * gri
				const yy = r.y + p.floor(p.random(1, r.h / gri)) * gri
				const ss = p.random(1, 4)
				fillA(rcol(), p.random(250) * p.random(1))
				p.ellipse(xx + 0.5, yy + 0.5, ss, ss)
			}
			yield

			veil(r, 20)

			// Circles split into pairs of tangent circles
			const ac: Circle[] = []
			const cs: Circle[] = []
			const ss = p.min(r.w, r.h) * p.random(0.2, 0.9)
			const xx =
				r.x +
				p.lerp(r.w * 0.5, p.random(ss * 0.5, r.w - ss * 0.5), p.random(0.8))
			const yy =
				r.y +
				p.lerp(r.h * 0.5, p.random(ss * 0.5, r.h - ss * 0.5), p.random(0.8))
			ac.push([xx, yy, ss])
			cs.push([xx, yy, ss])
			const div = p.floor(p.random(20))
			for (let j = 0; j < div; j++) {
				const ind = p.floor(p.random(ac.length))
				const c = ac[ind]
				const ns1 = c[2] * p.random(0.2, 0.8)
				const ns2 = c[2] - ns1
				const d1 = (ns1 - c[2]) * 0.5
				const d2 = (c[2] - ns2) * -0.5
				const a1 = p.random(p.TWO_PI)
				const a2 = a1 + p.PI
				const first: Circle = [
					c[0] + p.cos(a1) * d1,
					c[1] + p.sin(a1) * d1,
					ns1,
				]
				const second: Circle = [
					c[0] + p.cos(a2) * d2,
					c[1] + p.sin(a2) * d2,
					ns2,
				]
				ac.push(first, second)
				cs.push(first, second)
				ac.splice(ind, 1)
			}
			p.noStroke()
			for (const [cx, cy, cz] of cs) {
				arc2(cx, cy, cz, cz * 1.2, "#000000", 30, 0)
				arc2(cx, cy, cz, cz * 1.08, "#000000", 10, 0)
				p.fill(rcol())
				p.ellipse(cx, cy, cz, cz)
				arc2(cx, cy, cz, cz * 0.2, rcol(), 80, 0)
			}

			veil(r, 80)

			const cc = p.floor(p.random(1, 4))
			for (let j = 0; j < cc; j++) {
				montains(r.x, r.y, r.w, r.h)
			}
			yield
		}

		p.noFill()
		p.strokeWeight(1)
		for (let i = 0; i < 1000; i++) {
			const xx = p.random(W)
			const yy = p.random(H)
			const ss = REF * p.random(0.012)
			const a1 = p.random(p.TWO_PI)
			const a2 = a1 + p.random(p.HALF_PI)
			p.stroke(0, p.random(20))
			if (ss > 0 && a2 > a1) p.arc(xx + 1, yy + 1, ss, ss, a1, a2)
			strokeA(rcol(), p.random(240))
			if (ss > 0 && a2 > a1) p.arc(xx, yy, ss, ss, a1, a2)
		}
	}

	// Translucent vertical gradient over a panel, between two random colors
	const veil = (r: Rect, maxAlpha: number): void => {
		const top = rgba(rcol(), p.random(maxAlpha))
		const bottom = rgba(rcol(), p.random(maxAlpha))
		const gradient = ctx.createLinearGradient(0, r.y, 0, r.y + r.h)
		gradient.addColorStop(0, top)
		gradient.addColorStop(1, bottom)
		ctx.save()
		ctx.fillStyle = gradient
		ctx.fillRect(r.x, r.y, r.w, r.h)
		ctx.restore()
	}

	// Peaks along the bottom of a panel, shaded from c1 at the base to c2 at each peak
	const montains = (x: number, y: number, w: number, h: number): void => {
		const pts = [0, w]
		for (let i = 0; i < 10; i++) pts.push(p.random(w))
		pts.sort((a, b) => a - b)

		const c1 = rcol()
		const c2 = rcol()
		const base = rgba(c1, 255)
		const peak = rgba(c2, 255)
		ctx.save()
		for (let i = 0; i < pts.length - 1; i++) {
			const v1 = pts[i]
			const v2 = pts[i + 1]
			const m = p.lerp(v1, v2, p.random(0.2, 0.8))
			const hh = p.map(v2 - v1, 0, w, 0, h)
			if (hh <= 0) continue
			const gradient = ctx.createLinearGradient(0, y + h, 0, y + h - hh)
			gradient.addColorStop(0, base)
			gradient.addColorStop(1, peak)
			ctx.fillStyle = gradient
			ctx.beginPath()
			ctx.moveTo(x + v1, y + h)
			ctx.lineTo(x + m, y + h - hh)
			ctx.lineTo(x + v2, y + h)
			ctx.closePath()
			ctx.fill()
		}
		ctx.restore()
	}

	// Full ring from diameter s1 to s2, fading from alp1 to alp2 (Processing per-vertex alpha)
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		hex: string,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = Math.abs(s1 * 0.5)
		const r2 = Math.abs(s2 * 0.5)
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(hex, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(hex, r1 < r2 ? alp2 : alp1))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, p.TWO_PI)
		ctx.arc(x, y, inner, p.TWO_PI, 0, true)
		ctx.closePath()
		ctx.fill()
		ctx.restore()
	}

	const rgbOf = (hex: string): Rgb => {
		let rgb = rgbCache.get(hex)
		if (!rgb) {
			const c = p.color(hex)
			rgb = [p.red(c), p.green(c), p.blue(c)]
			rgbCache.set(hex, rgb)
		}
		return rgb
	}

	const rgba = (hex: string, alpha: number): string => {
		const rgb = rgbOf(hex)
		return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha / 255})`
	}

	const strokeA = (hex: string, alpha: number): void => {
		const rgb = rgbOf(hex)
		p.stroke(rgb[0], rgb[1], rgb[2], alpha)
	}

	const fillA = (hex: string, alpha: number): void => {
		const rgb = rgbOf(hex)
		p.fill(rgb[0], rgb[1], rgb[2], alpha)
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "clima",
	})
}

new p5(sketch)
