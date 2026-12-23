import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Parameter checks slow the many p5 calls below to a crawl
p5.disableFriendlyErrors = true

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		palette = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	// Processing's random(low, high) returns low when high is not above it
	const prandom = (low: number, high: number): number =>
		low >= high ? low : p.random(low, high)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(4, 0.5)

		const w = p.width
		const h = p.height
		// The Processing sketch was 960 x 960
		const span = p.min(w, h)
		unit = span / 960

		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "#474169"
		ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
		ctx.restore()

		const ss = prandom(20, p.random(120)) * unit
		const hh = Math.sqrt(ss * ss * 0.75)
		const cc = p.floor((p.max(w, h) * 1.4) / hh)

		ctx.save()
		ctx.translate(w * 0.5, h * 0.5)
		ctx.rotate(p.random(p.TAU))

		const det = p.random(0.01) / unit
		const des = p.random(1000)

		const max = p.random(p.random(2), 6)

		// Triangular lattice of faint strokes
		ctx.lineWidth = unit
		ctx.strokeStyle = "rgba(255,255,255,0.04)"
		for (let j = 0; j <= cc; j++) {
			const dy = (j % 2) * 0.5
			for (let i = 0; i <= cc; i++) {
				const xx = (i - cc * 0.5 + dy) * ss
				const yy = (j - cc * 0.5) * hh
				const r = ss
				const ang = p.floor(p.random(3)) * (p.TAU / 3)
				ctx.beginPath()
				ctx.moveTo(xx - Math.cos(ang) * r, yy - Math.sin(ang) * r)
				ctx.lineTo(xx + Math.cos(ang) * r, yy + Math.sin(ang) * r)
				ctx.stroke()
			}
		}

		const black: Rgb = [0, 0, 0]
		for (let j = 0; j <= cc; j++) {
			const dy = (j % 2) * 0.5
			for (let i = 0; i <= cc; i++) {
				const xx = (i - cc * 0.5 + dy) * ss
				const yy = (j - cc * 0.5) * hh
				const s = ss * p.noise(des + xx * det, des + yy * det) ** 0.8 * max

				if (p.random(1) < 0.08) {
					const ccc = p.floor(p.random(1, 6))
					for (let k = 0; k < ccc; k++) {
						const a1 = p.random(p.TAU)
						const a2 = a1 + p.random(0.6) * p.random(0.2, 1)
						const col = rcol()
						const alp1 = p.random(210)
						const alp2 = p.random(30)
						arc2(xx, yy, s, s * 3, a1, a2, col, alp1, alp2)
					}
				}

				arc2(xx, yy, s, s * 2, 0, p.TAU, rcol(), 20, 0)
				ctx.fillStyle = rgba(rcol(), 255)
				ctx.strokeStyle = "rgba(0,0,0,0.04)"
				ctx.beginPath()
				ctx.arc(xx, yy, s * 0.5, 0, p.TAU)
				ctx.fill()
				ctx.stroke()

				arc2(xx, yy, s * 0.1, s * 0.8, 0, p.TAU, rcol(), p.random(160, 180), 0)
				ctx.fillStyle = rgba(rcol(), 255)
				ctx.beginPath()
				ctx.arc(xx, yy, s * 0.06, 0, p.TAU)
				ctx.fill()
				arc2(xx, yy, 0, s * 0.1, 0, p.TAU, black, 20, 0)
			}
		}

		pelos()

		// The original opens a gradient overlay here but never closes the shape, so it is
		// never drawn; its random calls are kept
		rcol()
		p.random(16)
		rcol()
		p.random(16)

		peces()
		ctx.restore()
	}

	// Short noise-driven hairs
	const pelos = (): void => {
		const des = p.random(10000)
		const det = p.random(0.008) / unit
		ctx.lineCap = "butt"
		ctx.lineWidth = unit
		p.noiseDetail(1, 0.5)
		for (let i = 0; i < 1000; i++) {
			const lar = p.random(90) * p.random(0.1, 1)
			const md = p.max(p.width, p.height) * 0.72 + lar * unit
			let x = p.random(-md, md)
			let y = p.random(-md, md)
			ctx.strokeStyle = rgba(rcol(), p.random(80))
			ctx.beginPath()
			for (let j = 0; j < lar; j++) {
				const ang = p.noise(des + x * det, des + y * det) * p.TWO_PI * 2
				if (j === 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
				x += Math.cos(ang) * unit
				y += Math.sin(ang) * unit
			}
			ctx.stroke()
		}
	}

	// Tapered fish made of dots whose color drifts along the palette
	const peces = (): void => {
		const des = p.random(10000)
		const det = p.random(0.002) / unit
		p.noiseDetail(1, 0.5)
		const cc = p.floor(p.random(200))
		for (let i = 0; i < cc; i++) {
			let x = p.random(-100 * unit, p.width + 100 * unit)
			let y = p.random(-100 * unit, p.height + 100 * unit)
			rcol()
			const lar = p.random(20, 100)
			const ic = p.random(palette.length)
			const dc = p.random(0.01)
			for (let j = 0; j < lar; j++) {
				const ang = p.noise(des + x * det, des + y * det) * p.TWO_PI * 2
				const ss = Math.cos(p.map(j, 0, lar, 0, p.HALF_PI)) * lar * 0.3 * unit
				ctx.fillStyle = rgba(getColor(ic + dc * j), 255)
				ctx.beginPath()
				ctx.arc(x, y, Math.max(ss, 0) * 0.5, 0, p.TAU)
				ctx.fill()
				x += Math.cos(ang) * unit
				y += Math.sin(ang) * unit
			}
		}
	}

	// Ring sector between diameters s1 and s2, fading from alpha alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		if (a2 - a1 >= p.TWO_PI) {
			ctx.arc(x, y, outer, 0, p.TWO_PI)
			if (inner > 0) ctx.arc(x, y, inner, p.TWO_PI, 0, true)
			ctx.fill("evenodd")
			return
		}
		ctx.arc(x, y, outer, a1, a2)
		if (inner > 0) ctx.arc(x, y, inner, a2, a1, true)
		else ctx.lineTo(x, y)
		ctx.closePath()
		ctx.fill()
	}

	const rgba = (col: Rgb, alpha: number): string => {
		const a = Math.min(Math.max(alpha, 0), 255) / 255
		return `rgba(${col[0]},${col[1]},${col[2]},${a})`
	}

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	const getColor = (v: number): Rgb => {
		const n = palette.length
		const value = Math.abs(v) % n
		const c1 = palette[Math.floor(value) % n]
		const c2 = palette[Math.floor(value + 1) % n]
		const t = value % 1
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
		algorithmName: "mares",
	})
}

new p5(sketch)
