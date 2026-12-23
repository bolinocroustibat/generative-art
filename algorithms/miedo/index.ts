import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Disc = { x: number; y: number; z: number }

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

		ctx.fillStyle = "#000000"
		ctx.fillRect(0, 0, w, h)

		const back = rcol()
		const hh = h * 1.1
		const black: Rgb = [0, 0, 0]
		const white: Rgb = [255, 255, 255]

		// Four hazy layers of dust and glowing bubbles
		const dust = Math.round((2000 * w * h) / (span * span))
		const bubbles = Math.max(1, Math.round((5 * w) / span))
		for (let c = 0; c < 4; c++) {
			verticalFade(back, 0, lerpRgb(back, rcol(), 0.5), 255, hh)
			for (let i = 0; i < dust; i++) {
				const x = p.random(w)
				const y = p.random(hh)
				const s = p.random(2) * p.random(1) * unit
				ellipse(x, y, s, rgba(rcol(), p.random(200, 256)))
			}

			for (let i = 0; i < bubbles; i++) {
				const s = span * p.random(0.1, 0.8) * p.random(1)
				const x = p.random(w)
				const y = p.random(-s, hh + s)
				arc2(x, y, s, s * 2.6, black, 14, 0)
				const col = getColor(p.random(palette.length))
				ellipse(x, y, s, rgba(col, 255))
				arc2(x, y, s * 0.4, s, black, 0, 20)
				arc2(x, y, 0, s, black, 0, 30)
				arc2(x, y, s * 0.8, s, col, 0, 80)
				arc2(x, y, s * 1.1, s, col, 0, 40)
			}

			verticalFade(back, 0, back, p.random(40, 110), hh)
		}

		// Thin two-tone streaks with a dot at their center
		const det1 = p.random(0.002, 0.003) / unit
		const des1 = p.random(1000)
		const det2 = p.random(0.002, 0.003) / unit
		const des2 = p.random(1000)
		const ang = p.random(p.TAU)
		const streaks = Math.round((100000 * w * h) / (span * span))
		for (let i = 0; i < streaks; i++) {
			const x = p.random(w)
			const y = p.random(h)
			let s =
				p.random(0.04) * p.random(1) * p.noise(des1 + x * det1, des1 + y * det1)
			s -= 0.02
			if (s < 0) continue
			s *= span
			const a = ang + p.TAU * p.noise(des2 + x * det2, des2 + y * det2) * 0.1
			const d = s * prandom(2, p.random(30))
			const c1 = rcol()
			const c2 = rcol()
			const ca = Math.cos(a)
			const sa = Math.sin(a)
			const nx = Math.cos(a - p.HALF_PI) * s * 0.1
			const ny = Math.sin(a - p.HALF_PI) * s * 0.1
			const gradient = ctx.createLinearGradient(
				x - ca * d,
				y - sa * d,
				x + ca * d,
				y + sa * d,
			)
			gradient.addColorStop(0, rgba(c1, 255))
			gradient.addColorStop(1, rgba(c2, 255))
			ctx.fillStyle = gradient
			ctx.beginPath()
			ctx.moveTo(x - ca * d + nx, y - sa * d + ny)
			ctx.lineTo(x - ca * d - nx, y - sa * d - ny)
			ctx.lineTo(x + ca * d - nx, y + sa * d - ny)
			ctx.lineTo(x + ca * d + nx, y + sa * d + ny)
			ctx.closePath()
			ctx.fill()

			ellipse(x, y, s, rgba(rcol(), 255))
			arc2(x, y, s, s * 2, white, 20, 0)
		}

		// Non-overlapping discs with a cone, a radar arm and a glow
		const points: Disc[] = []
		const step = 20 * unit
		const tries = Math.round((100 * w * h) / (span * span))
		for (let i = 0; i < tries; i++) {
			const x = p.random(w)
			const y = p.random(h)
			let s = span * p.random(0.12)
			s -= s % step
			let add = true
			for (const other of points) {
				if (Math.hypot(x - other.x, y - other.y) < (s + other.z) * 0.5) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y, z: s })
		}

		const radars: Disc[] = []
		ctx.lineWidth = unit
		for (const pt of points) {
			ellipse(pt.x, pt.y, pt.z, rgba(rcol(), 255))

			const dir = p.random(p.TAU)
			const des = pt.z * p.random(1) * p.random(0.4, 4)
			arc3(
				pt.x,
				pt.y,
				pt.z,
				pt.x + Math.cos(dir) * des,
				pt.y + Math.sin(dir) * des,
				pt.z * p.random(2),
				rcol(),
				0,
				120,
			)
			// The arm follows the global angle, not dir
			const radar: Disc = {
				x: pt.x + Math.cos(ang) * des,
				y: pt.y + Math.sin(ang) * des,
				z: pt.z * 0.1,
			}
			const colRadar = rcol()
			ctx.strokeStyle = rgba(colRadar, 255)
			ctx.beginPath()
			ctx.moveTo(pt.x, pt.y)
			ctx.lineTo(radar.x, radar.y)
			ctx.stroke()
			ctx.fillStyle = rgba(colRadar, 255)
			ctx.beginPath()
			ctx.arc(radar.x, radar.y, radar.z * 0.5, 0, p.TAU)
			ctx.fill()
			ctx.stroke()
			radars.push(radar)
			arc2(pt.x, pt.y, pt.z, 0, rcol(), 0, 120)
		}

		for (let i = 0; i < radars.length; i++) {
			const r1 = radars[i]
			for (let j = i + 1; j < radars.length; j++) {
				const r2 = radars[j]
				const dis = Math.hypot(r1.x - r2.x, r1.y - r2.y)
				if (dis > (r1.z + r2.z) * 14) continue
				ctx.strokeStyle = "rgba(255,255,255,0.04)"
				ctx.beginPath()
				ctx.moveTo(r1.x, r1.y)
				ctx.lineTo(r2.x, r2.y)
				ctx.stroke()
				ctx.strokeStyle = rgba(rcol(), p.random(80))
				lineDashed(r1.x, r1.y, r2.x, r2.y, 8 * unit, 0.5)
			}
		}
	}

	// Full-width band from the top, fading from (c1, a1) to (c2, a2) at y = hh
	const verticalFade = (
		c1: Rgb,
		a1: number,
		c2: Rgb,
		a2: number,
		hh: number,
	): void => {
		const gradient = ctx.createLinearGradient(0, 0, 0, hh)
		gradient.addColorStop(0, rgba(c1, a1))
		gradient.addColorStop(1, rgba(c2, a2))
		ctx.fillStyle = gradient
		ctx.fillRect(0, 0, p.width, hh)
	}

	// Tube from one circle to another, each side a quad fading from alp1 to alp2
	const arc3 = (
		x1: number,
		y1: number,
		s1: number,
		x2: number,
		y2: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = Math.max(2, Math.floor(Math.max(r1, r2) * p.PI))
		const da = p.TAU / cc
		ctx.strokeStyle = "rgba(0,0,0,0.047)"
		for (let i = 0; i < cc; i++) {
			const ang = da * i
			const ax = x1 + Math.cos(ang) * r1
			const ay = y1 + Math.sin(ang) * r1
			const bx = x1 + Math.cos(ang + da) * r1
			const by = y1 + Math.sin(ang + da) * r1
			const cx = x2 + Math.cos(ang + da) * r2
			const cy = y2 + Math.sin(ang + da) * r2
			const dx = x2 + Math.cos(ang) * r2
			const dy = y2 + Math.sin(ang) * r2
			const gradient = ctx.createLinearGradient(
				(ax + bx) * 0.5,
				(ay + by) * 0.5,
				(cx + dx) * 0.5,
				(cy + dy) * 0.5,
			)
			gradient.addColorStop(0, rgba(col, alp1))
			gradient.addColorStop(1, rgba(col, alp2))
			ctx.fillStyle = gradient
			ctx.beginPath()
			ctx.moveTo(ax, ay)
			ctx.lineTo(bx, by)
			ctx.lineTo(cx, cy)
			ctx.lineTo(dx, dy)
			ctx.closePath()
			ctx.fill()
			ctx.stroke()
		}
	}

	const lineDashed = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		jump: number,
		amp: number,
	): void => {
		const dir = Math.atan2(y2 - y1, x2 - x1)
		const dis = Math.hypot(x2 - x1, y2 - y1)
		const desx = Math.cos(dir)
		const desy = Math.sin(dir)
		const cc = Math.floor(dis / jump)
		ctx.beginPath()
		for (let i = 0; i < cc; i++) {
			const a = jump * i
			const b = jump * (i + amp)
			ctx.moveTo(x1 + desx * a, y1 + desy * a)
			ctx.lineTo(x1 + desx * b, y1 + desy * b)
		}
		ctx.stroke()
	}

	const ellipse = (x: number, y: number, d: number, style: string): void => {
		ctx.fillStyle = style
		ctx.beginPath()
		ctx.arc(x, y, Math.abs(d) * 0.5, 0, p.TWO_PI)
		ctx.fill()
	}

	// Full ring between diameters s1 and s2, fading from alpha alp1 to alp2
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
		ctx.fill("evenodd")
	}

	const rgba = (col: Rgb, alpha: number): string => {
		const a = Math.min(Math.max(alpha, 0), 255) / 255
		return `rgba(${col[0]},${col[1]},${col[2]},${a})`
	}

	const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	const getColor = (v: number): Rgb => {
		const n = palette.length
		const value = Math.abs(v) % n
		const c1 = palette[Math.floor(value) % n]
		const c2 = palette[Math.floor(value + 1) % n]
		return lerpRgb(c1, c2, value % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "miedo",
	})
}

new p5(sketch)
