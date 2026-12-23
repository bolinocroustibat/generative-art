import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Point = [number, number]
type Disc = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	let unit = 1
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#010101")

		// The original was drawn on a 960 px canvas.
		unit = p.min(p.width, p.height) / 960

		desAng = p.random(1000)
		detAng = p.random(0.002, 0.01) * 0.02
		desDes = p.random(1000)
		detDes = p.random(0.002, 0.01) * 0.8

		const cc = p.floor(p.random(300, 360) * 0.8)
		const bb = 80 * unit
		const ssx = (p.width - bb * 2) / cc
		const ssy = (p.height - bb * 2) / cc

		const ic = p.random(1)
		const dc = p.random(0.02) * p.random(1) * p.random(1)
		for (let j = 0; j <= cc; j++) {
			const color = withAlpha(getColor(ic + dc * j), 140)
			nline(bb, bb + j * ssy, p.width - bb, bb + j * ssy, color)
		}
		for (let j = 0; j <= cc; j++) {
			const color = withAlpha(getColor(ic + dc * j), 140)
			nline(bb + j * ssx, bb, bb + j * ssx, p.height - bb, color)
		}

		const discs: Disc[] = []
		const c = 40
		for (let j = 0; j < c; j++) {
			const v2 = p.map(j, 0, c - 1, 0, 1)
			for (let i = 0; i < c; i++) {
				const v1 = p.map(i, 0, c - 1, 0, 1)
				discs.push({
					x: p.width * p.lerp(0.1, 0.9, v1),
					y: p.height * p.lerp(0.1, 0.9, v2),
					s: (960 * unit * p.random(0.1, 0.8)) / c,
				})
			}
		}

		for (let i = 0; i < 10000; i++) {
			const disc = {
				x: p.width * p.random(0.15, 0.85),
				y: p.height * p.random(0.15, 0.85),
				s: 960 * unit * p.random(0.05, 0.25),
			}
			let add = true
			for (const other of discs) {
				const gap = Math.hypot(disc.x - other.x, disc.y - other.y)
				if (gap < (disc.s + other.s) * 0.5) {
					add = false
					break
				}
			}
			if (add) discs.push(disc)
		}

		p.noStroke()
		for (const disc of discs) {
			circle(disc.x, disc.y, disc.s, getRandomColor(p, colors))
		}
	}

	// Disc made of triangles around its desformed center, like the original TRIANGLE shape.
	const circle = (x: number, y: number, s: number, color: p5.Color): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const r = s * 0.5
		const cc = p.floor(p.max(8, (r / unit) * p.PI))
		const da = p.TAU / cc
		const center = desform(x, y)
		let previous: Point = center
		ctx.save()
		ctx.fillStyle = color.toString()
		ctx.beginPath()
		for (let i = 0; i <= cc; i++) {
			const current = desform(x + p.cos(da * i) * r, y + p.sin(da * i) * r)
			if (i > 0) {
				// Wind every triangle the same way so the nonzero fill is their union.
				const cross =
					(current[0] - center[0]) * (previous[1] - center[1]) -
					(current[1] - center[1]) * (previous[0] - center[0])
				const [a, b] = cross >= 0 ? [current, previous] : [previous, current]
				ctx.moveTo(a[0], a[1])
				ctx.lineTo(b[0], b[1])
				ctx.lineTo(center[0], center[1])
				ctx.closePath()
			}
			previous = current
		}
		ctx.fill("nonzero")
		ctx.restore()
	}

	// Polyline drawn straight on the 2D context: p5's vertex() is too slow for ~500k points.
	const nline = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		color: p5.Color,
	): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const cc = Math.floor(Math.hypot(x2 - x1, y2 - y1) / unit)
		ctx.save()
		ctx.strokeStyle = color.toString()
		ctx.lineWidth = 1
		ctx.beginPath()
		for (let i = 0; i < cc; i++) {
			const v = i / (cc - 1)
			const [x, y] = desform(x1 + (x2 - x1) * v, y1 + (y2 - y1) * v)
			if (i === 0) ctx.moveTo(x, y)
			else ctx.lineTo(x, y)
		}
		ctx.stroke()
		ctx.restore()
	}

	// Noise is sampled in the original 960 px space so the pattern keeps its scale.
	const desform = (x: number, y: number): Point => {
		const nx = x / unit
		const ny = y / unit
		const ang =
			simplexNoise(desAng + nx * detAng, desAng + ny * detAng) * p.TAU * 30
		const des =
			simplexNoise(desDes + nx * detDes, desDes + ny * detDes) * 90 * unit
		return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
	}

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % 1
		const ind1 = p.floor(v * colors.length)
		const ind2 = (ind1 + 1) % colors.length
		return p.lerpColor(
			p.color(colors[ind1]),
			p.color(colors[ind2]),
			(v * colors.length) % 1,
		)
	}

	const withAlpha = (color: p5.Color, alpha: number): p5.Color => {
		color.setAlpha(alpha)
		return color
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ailan",
	})
}

new p5(sketch)
