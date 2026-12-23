import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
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
		const bg = rcol()
		p.background(bg[0], bg[1], bg[2])

		// The original is 960 px: pixel constants scale with the canvas
		const sc = p.min(p.width, p.height) / 960
		const black: Rgb = [0, 0, 0]
		const white: Rgb = [255, 255, 255]

		const ss = 30 * sc
		ctx.save()
		for (let yy = 0; yy < p.height + ss; yy += ss) {
			for (let xx = 0; xx < p.width + ss; xx += ss) {
				fillRect(xx, yy, 2 * sc, 2 * sc, white, 40)
				fillRect(xx, yy, 20 * sc, 20 * sc, white, 10)
			}
		}

		const cc = 200
		for (let i = 0; i < cc; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			ctx.save()
			ctx.translate(x, y)
			ctx.rotate(p.random(p.TWO_PI))
			rr(
				p.random(80, p.random(100, 220)) * 0.8 * sc,
				p.floor(p.random(6, 20)),
				p.random(0.1, 0.9),
			)
			ctx.restore()
		}

		const ll = p.floor(p.random(2, 10) * p.random(1, 2))
		for (let i = 0; i < ll; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(240) * sc
			const c = p.floor(p.random(2, 30))
			for (let j = 0; j < c; j++) {
				fillRect(x, y + 4 * sc * j, s, 1.5 * sc, black, 255)
			}
		}

		for (let i = 0; i < 50; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(100) * sc
			ellipse(
				x + s * p.random(-0.1, 0.1),
				y + s * p.random(-0.1, 0.1),
				s * 1.1,
				black,
				16,
			)
			ellipse(x, y, s, rcol(), 255)
			arc2(x, y, s * 0.82, s, white, 0, 20)
			arc2(x, y, s * 0.2, s, black, 0, 20)
			arc2(x, y, s, s * 1.6, black, 30, 0)
		}
		ctx.restore()
	}

	const rr = (s: number, cc: number, amp: number): void => {
		const black: Rgb = [0, 0, 0]
		if (p.random(1) < 0.8) {
			fillRect(-s * 0.5, -s * 0.5, s, s, [255, 255, 255], 255)
		}
		const dw = s / cc
		const ww = dw * amp
		// The original picks an accent fill here that the stripes overwrite
		if (p.random(1) < 0.02) rcol()
		const ss = 1.04
		for (let i = 0; i < cc; i++) {
			fillRect(
				-s * 0.5 * ss + dw * ss * i,
				-s * 0.5 * ss,
				ww * ss,
				s * ss,
				black,
				20,
			)
			fillRect(-s * 0.5 + dw * i, -s * 0.5, ww, s, black, 255)
		}
	}

	const fillRect = (
		x: number,
		y: number,
		w: number,
		h: number,
		col: Rgb,
		alpha: number,
	): void => {
		ctx.fillStyle = rgba(col, alpha)
		ctx.fillRect(x, y, w, h)
	}

	const ellipse = (
		x: number,
		y: number,
		s: number,
		col: Rgb,
		alpha: number,
	): void => {
		ctx.fillStyle = rgba(col, alpha)
		ctx.beginPath()
		ctx.arc(x, y, Math.abs(s) * 0.5, 0, p.TWO_PI)
		ctx.fill()
	}

	// Ring between diameters s1 (alpha alp1) and s2 (alpha alp2), with a linear fade
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = Math.abs(s1) * 0.5
		const r2 = Math.abs(s2) * 0.5
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, p.TWO_PI)
		if (inner > 0) ctx.arc(x, y, inner, p.TWO_PI, 0, true)
		ctx.fill()
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "thepaper",
	})
}

new p5(sketch)
