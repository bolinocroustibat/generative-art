import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Disc = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0
	let amplitude = 42

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// The original asks for P3D but only draws flat shapes: P2D keeps its coordinates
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
		const size = p.min(p.width, p.height)
		const sc = size / 960

		const cg = p.floor(p.random(40, 120))
		ctx.strokeStyle = "rgba(0,0,0,0.035)"
		ctx.lineWidth = 0.5 * sc
		for (let j = 0; j <= cg; j++) {
			const v = j / cg
			const x = p.width * p.lerp(0.01, 0.99, v)
			line(x, p.height * 0.01, x, p.height * 0.99)
			const y = p.height * p.lerp(0.01, 0.99, v)
			line(p.width * 0.01, y, p.width * 0.99, y)
		}

		desAng = p.random(1000)
		detAng = (p.random(0.002, 0.006) * 0.02) / sc
		desDes = p.random(1000)
		detDes = (p.random(0.002, 0.006) * 0.8) / sc
		amplitude = 140 * 0.3 * sc

		p.noiseDetail(1)

		const cc = p.floor(p.random(300, 360) * 0.8)
		const bb = 80 * sc
		const ssx = (p.width - bb * 2) / cc
		const ssy = (p.height - bb * 2) / cc

		const ic = p.random(1)
		let dc = p.random(0.01, 0.02) * p.random(1) * p.random(1)
		for (let j = 0; j < 40; j++) {
			const x1 = p.random(bb, p.width - bb)
			const y1 = p.random(bb, p.height - bb)
			const x2 = p.random(bb, p.width - bb)
			const y2 = p.random(bb, p.height - bb)
			ctx.lineWidth = p.random(0.8, 1) * sc
			ctx.strokeStyle = rgba(getColor(ic + dc * j), 255)
			nline(x1, y1, x2, y2)
		}
		dc = p.random(0.01, 0.02) * p.random(1) * p.random(1)
		ctx.lineWidth = 0.2 * sc
		for (let j = 0; j <= cc; j++) {
			ctx.strokeStyle = rgba(getColor(ic + dc * j), 140)
			nline(bb, bb + j * ssy, p.width - bb, bb + j * ssy)
		}
		for (let j = 0; j <= cc; j++) {
			ctx.strokeStyle = rgba(getColor(ic + dc * j), 140)
			nline(bb + j * ssx, bb, bb + j * ssx, p.height - bb)
		}

		const points: Disc[] = []

		// Consumed by the original, overwritten below
		p.random(0.01)
		p.random(1000)

		for (let i = 0; i < 10000; i++) {
			const disc: Disc = {
				x: p.width * p.random(0.15, 0.85),
				y: p.height * p.random(0.15, 0.85),
				s: size * p.random(0.05, 0.25),
			}
			let add = true
			for (const other of points) {
				const d = p.dist(disc.x, disc.y, other.x, other.y)
				if (d < (disc.s + other.s) * 0.5) {
					add = false
					break
				}
			}
			if (add) points.push(disc)
		}

		const det = p.random(0.01) / sc
		const des = p.random(100)

		for (const disc of points) {
			ctx.fillStyle = rgba(
				getColor(p.noise(des + disc.x * det, des + disc.y * det) * 10),
				255,
			)
			circle(disc.x, disc.y, disc.s)
			ctx.fillStyle = rgba(rcol(), 255)
			circle(disc.x, disc.y, disc.s * 0.4)
		}
	}

	const line = (x1: number, y1: number, x2: number, y2: number): void => {
		ctx.beginPath()
		ctx.moveTo(x1, y1)
		ctx.lineTo(x2, y2)
		ctx.stroke()
	}

	const circle = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const cc = p.floor(Math.max(8, r * p.PI))
		const da = p.TAU / cc
		ctx.beginPath()
		for (let i = 0; i <= cc; i++) {
			const [px, py] = desform(
				x + Math.cos(da * i) * r,
				y + Math.sin(da * i) * r,
			)
			ctx.lineTo(px, py)
		}
		ctx.closePath()
		ctx.fill()
	}

	const nline = (x1: number, y1: number, x2: number, y2: number): void => {
		const cc = p.floor(p.dist(x1, y1, x2, y2))
		ctx.beginPath()
		for (let i = 0; i < cc; i++) {
			const v = i / (cc - 1)
			const [px, py] = desform(p.lerp(x1, x2, v), p.lerp(y1, y2, v))
			ctx.lineTo(px, py)
		}
		ctx.stroke()
	}

	const desform = (x: number, y: number): [number, number] => {
		const ang = simplexNoise(desAng + x * detAng, desAng + y * detAng) * p.TAU
		const des =
			simplexNoise(desDes + x * detDes, desDes + y * detDes) * amplitude
		return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	// Palette position in [0, 1), wrapping around
	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % 1
		const ind1 = p.floor(v * n)
		const ind2 = (ind1 + 1) % n
		const c1 = rgbColors[ind1]
		const c2 = rgbColors[ind2]
		const t = (v * n) % 1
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
		algorithmName: "totop",
	})
}

new p5(sketch)
