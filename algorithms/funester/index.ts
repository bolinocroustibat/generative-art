import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Rgba = [number, number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	// The Processing sketch was 960 x 960
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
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
		p.noiseDetail(4, 0.5)
		unit = p.min(p.width, p.height) / 960

		ctx.fillStyle = rgba(rcol(), 255)
		ctx.fillRect(0, 0, p.width, p.height)

		// Circles packed without overlap
		const ps: [number, number, number][] = []
		const dist = p.random(3, 4.8)
		const tries = p.round(
			(10000 * p.width * p.height) / (960 * 960 * unit * unit),
		)
		for (let i = 0; i < tries; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = 960 * unit * p.random(0.02, 0.1) * 0.08
			let add = true
			for (const o of ps) {
				if (p.dist(o[0], o[1], x, y) < (s + o[2]) * dist) {
					add = false
					break
				}
			}
			if (add) ps.push([x, y, s])
		}

		let weight = 0
		for (const [x, y, s] of ps) {
			const col = rcol()
			ctx.fillStyle = rgba(col, 255)
			ctx.beginPath()
			ctx.arc(x, y, s * 0.5, 0, p.TAU)
			ctx.fill()
			// After the first circle, Processing keeps the previous stroke on the fill
			if (weight > 0) {
				ctx.strokeStyle = rgba(col, 255)
				ctx.lineWidth = weight
				ctx.stroke()
			}
			weight = s * 0.05
			ctx.strokeStyle = rgba(col, 255)
			ctx.lineWidth = weight
			ctx.beginPath()
			ctx.arc(x, y, s * 0.8, 0, p.TAU)
			ctx.stroke()
		}

		const cc = p.floor(p.random(5, p.random(5, 15))) * 2
		const ss = p.width / cc
		const cols = cc
		const rows = p.ceil(p.height / ss - 1e-6)

		ctx.lineWidth = 1
		const cx = p.width / 2
		const cy = p.height / 2
		for (let i = 0; i < cc; i++) {
			ctx.strokeStyle = rgba(rcol(), 255)
			ctx.strokeRect(cx - (i * ss) / 2, cy - (i * ss) / 2, i * ss, i * ss)
			ctx.strokeStyle = rgba(rcol(), 20)
			ctx.fillStyle = rgba(rcol(), 8)
			ctx.beginPath()
			ctx.arc(cx, cy, ((cc - i) * ss) / 2, 0, p.TAU)
			ctx.fill()
			ctx.stroke()
		}

		const det = p.random(0.01) / unit
		const des = p.random(1000000)
		const sdet = p.random(0.02) / unit
		const sdes = p.random(100000)
		p.noiseDetail(1, 0.5)
		const amp = p.random(0.1, 0.4)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const x1 = i * ss
				const x2 = (i + 1) * ss
				const y1 = j * ss
				const y2 = (j + 1) * ss

				// Quad with one color per corner, in Processing's vertex order
				const rnd = p.floor(p.random(2))
				let c00: Rgba | null = null
				if (rnd === 0) c00 = cornerColor()
				const c10 = cornerColor()
				const c11 = cornerColor()
				const c01 = cornerColor()
				if (rnd === 1) c00 = cornerColor()
				if (c00) gradientQuad(x1, y1, x2, y2, c00, c10, c11, c01)

				ctx.lineWidth = 1
				ctx.strokeStyle = rgba(rcol(), 255)
				line(x1, y1, x1, y2)
				ctx.strokeStyle = rgba(rcol(), 255)
				line(x1, y1, x2, y1)

				const sss = ss * amp
				const nn = p.noise(sdes + x1 * sdet, sdes + y1 * sdet)
				circle(x1, y1, sss, rgba(rcol(), 255))
				const c1 = rcol()
				circle(x1, y1, ss * 2, rgba(c1, p.random(12)))
				const c2 = rcol()
				circle(x1, y1, ss, rgba(c2, p.random(12)))
				arc2(x1, y1, sss, sss * 5, rcol(), 20, 0)
				arc2(x1, y1, sss, sss * 2, rcol(), 40, 0)
				// Processing passes det where des was meant, kept as is
				const ang = p.noise(des + x1 * det, det + y1 * det) * p.TAU * 2
				ctx.fillStyle = rgba(rcol(), 255)
				ctx.beginPath()
				ctx.moveTo(x1, y1)
				ctx.arc(x1, y1, sss * 0.5, ang, ang + p.PI)
				ctx.closePath()
				ctx.fill()
				circle(x1, y1, sss * 0.1 * nn, rgba(rcol(), 255))
				const s = ss * nn * 0.5
				ctx.fillStyle = rgba(rcol(), 255)
				ctx.fillRect(x1 + ss * 0.5 - s / 2, y1 + ss * 0.5 - s / 2, s, s)
			}
		}
	}

	const cornerColor = (): Rgba => {
		const c = rcol()
		return [c[0], c[1], c[2], p.random(120) * p.random(1)]
	}

	// Bilinear blend of four corner colors, drawn as thin strips of horizontal gradients
	const gradientQuad = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		c00: Rgba,
		c10: Rgba,
		c11: Rgba,
		c01: Rgba,
	): void => {
		const steps = Math.max(1, Math.ceil((y2 - y1) / 3))
		for (let k = 0; k < steps; k++) {
			const ya = y1 + ((y2 - y1) * k) / steps
			const yb = y1 + ((y2 - y1) * (k + 1)) / steps
			const t = (k + 0.5) / steps
			const left = mix(c00, c01, t)
			const right = mix(c10, c11, t)
			const gradient = ctx.createLinearGradient(x1, 0, x2, 0)
			gradient.addColorStop(0, rgbaFrom(left))
			gradient.addColorStop(1, rgbaFrom(right))
			ctx.fillStyle = gradient
			ctx.fillRect(x1, ya, x2 - x1, yb - ya + 0.25)
		}
	}

	const mix = (a: Rgba, b: Rgba, t: number): Rgba => {
		return [
			a[0] + (b[0] - a[0]) * t,
			a[1] + (b[1] - a[1]) * t,
			a[2] + (b[2] - a[2]) * t,
			a[3] + (b[3] - a[3]) * t,
		]
	}

	const line = (x1: number, y1: number, x2: number, y2: number): void => {
		ctx.beginPath()
		ctx.moveTo(x1, y1)
		ctx.lineTo(x2, y2)
		ctx.stroke()
	}

	const circle = (x: number, y: number, d: number, style: string): void => {
		ctx.fillStyle = style
		ctx.beginPath()
		ctx.arc(x, y, Math.abs(d) * 0.5, 0, p.TAU)
		ctx.fill()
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

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rgbaFrom = (c: Rgba): string => {
		return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${c[3] / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "funester",
	})
}

new p5(sketch)
