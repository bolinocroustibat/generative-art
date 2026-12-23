import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Circle = { x: number; y: number; z: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let mainCtx: CanvasRenderingContext2D

	// Domain warp shared by lines and circles
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0
	let warp = 140
	// Circles are drawn over several frames
	let points: Circle[] = []
	let cursor = 0
	let colorDet = 0
	let colorDes = 0
	const FRAME_BUDGET = 40

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		mainCtx = p.drawingContext as CanvasRenderingContext2D
		// Software-backed layer: many small fills rasterize much faster there
		const layer = document.createElement("canvas")
		layer.width = mainCtx.canvas.width
		layer.height = mainCtx.canvas.height
		const layerCtx = layer.getContext("2d", { willReadFrequently: true })
		if (!layerCtx) throw new Error("2D context unavailable")
		ctx = layerCtx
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
		mainCtx.canvas.dataset.done = "false"
		const d = p.pixelDensity()
		ctx.setTransform(d, 0, 0, d, 0, 0)
		ctx.fillStyle = rgba(rcol(), 255)
		ctx.fillRect(0, 0, p.width, p.height)

		// The Processing sketch was 960 x 960
		const unit = p.min(p.width, p.height) / 960
		warp = 140 * unit

		const cg = p.floor(p.random(40, 120))
		ctx.strokeStyle = "rgba(0, 0, 0, 0.035)"
		ctx.lineWidth = 0.5 * unit
		ctx.beginPath()
		for (let j = 0; j <= cg; j++) {
			const v = j / cg
			const x = p.width * p.lerp(0.01, 0.99, v)
			ctx.moveTo(x, p.height * 0.01)
			ctx.lineTo(x, p.height * 0.99)
			const y = p.height * p.lerp(0.01, 0.99, v)
			ctx.moveTo(p.width * 0.01, y)
			ctx.lineTo(p.width * 0.99, y)
		}
		ctx.stroke()

		desAng = p.random(1000)
		detAng = (p.random(0.002, 0.006) * 0.02) / unit
		desDes = p.random(1000)
		detDes = (p.random(0.002, 0.006) * 0.8) / unit

		p.noiseDetail(1)

		const cc = p.floor(p.random(300, 360) * 0.8)
		const bb = 80 * unit
		const ssx = (p.width - bb * 2) / cc
		const ssy = (p.height - bb * 2) / cc

		const ic = p.random(1)
		let dc = p.random(0.01, 0.02) * p.random(1) * p.random(1)
		for (let j = 0; j < 40; j++) {
			const x1 = p.random(bb, p.width - bb)
			const y1 = p.random(bb, p.height - bb)
			const x2 = p.random(bb, p.width - bb)
			const y2 = p.random(bb, p.height - bb)
			ctx.lineWidth = p.random(0.8, 1) * unit
			ctx.strokeStyle = rgba(getColor(ic + dc * j), 255)
			nline(x1, y1, x2, y2)
		}
		dc = p.random(0.01, 0.02) * p.random(1) * p.random(1)
		ctx.lineWidth = 0.2 * unit
		for (let j = 0; j <= cc; j++) {
			ctx.strokeStyle = rgba(getColor(ic + dc * j), 140)
			nline(bb, bb + j * ssy, p.width - bb, bb + j * ssy)
		}
		for (let j = 0; j <= cc; j++) {
			ctx.strokeStyle = rgba(getColor(ic + dc * j), 140)
			nline(bb + j * ssx, bb, bb + j * ssx, p.height - bb)
		}

		points = []

		const det = p.random(0.01) / unit
		const des = p.random(1000)
		const c = 300
		// Dot size follows the mean side so the grid stays packed on any aspect ratio
		const side = p.sqrt(p.width * p.height)
		for (let j = 0; j < c; j++) {
			const v2 = p.map(j, 0, c - 1, 0, 1)
			for (let i = 0; i < c; i++) {
				const v1 = p.map(i, 0, c - 1, 0, 1)
				const x = p.width * p.lerp(0.1, 0.9, v1)
				const y = p.height * p.lerp(0.1, 0.9, v2)
				const s =
					(side * (p.random(1.8, 2) * p.noise(des + x * det, des + y * det))) /
					c
				points.push({ x, y, z: s })
			}
		}

		// Large circles only land where they overlap no other circle
		const gx = (p.width * 0.8) / (c - 1)
		const gy = (p.height * 0.8) / (c - 1)
		for (let i = 0; i < 10000; i++) {
			const x = p.width * p.random(0.15, 0.85)
			const y = p.height * p.random(0.15, 0.85)
			const s = side * p.random(0.05, 0.25)
			// The nearest grid dot almost always rejects it: test it first
			const ni = p.constrain(p.round((x - p.width * 0.1) / gx), 0, c - 1)
			const nj = p.constrain(p.round((y - p.height * 0.1) / gy), 0, c - 1)
			const near = points[nj * c + ni]
			if (p.dist(x, y, near.x, near.y) < (s + near.z) * 0.5) continue
			let add = true
			for (const other of points) {
				if (p.dist(x, y, other.x, other.y) < (s + other.z) * 0.5) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y, z: s })
		}

		colorDet = p.random(0.01) / unit
		colorDes = p.random(100)
		cursor = 0
		p.loop()
	}

	p.draw = (): void => {
		if (cursor >= points.length) {
			if (p.isLooping()) {
				p.noLoop()
				mainCtx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (cursor < points.length && performance.now() - start < FRAME_BUDGET) {
			const pt = points[cursor]
			ctx.fillStyle = rgba(
				getColor(
					p.noise(colorDes + pt.x * colorDet, colorDes + pt.y * colorDet) * 10,
				),
				255,
			)
			circle(pt.x, pt.y, pt.z)
			cursor++
		}
		mainCtx.drawImage(ctx.canvas, 0, 0, p.width, p.height)
	}

	// Warped circle outline (the original fills it as a triangle fan around its center)
	const circle = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const cc = p.floor(p.max(8, r * p.PI))
		const da = p.TAU / cc
		ctx.beginPath()
		for (let i = 0; i < cc; i++) {
			const [ax, ay] = desform(
				x + Math.cos(da * i) * r,
				y + Math.sin(da * i) * r,
			)
			if (i === 0) ctx.moveTo(ax, ay)
			else ctx.lineTo(ax, ay)
		}
		ctx.fill()
	}

	const nline = (x1: number, y1: number, x2: number, y2: number): void => {
		const cc = p.floor(p.dist(x1, y1, x2, y2))
		ctx.beginPath()
		for (let i = 0; i < cc; i++) {
			const v = cc > 1 ? i / (cc - 1) : 0
			const [x, y] = desform(p.lerp(x1, x2, v), p.lerp(y1, y2, v))
			if (i === 0) ctx.moveTo(x, y)
			else ctx.lineTo(x, y)
		}
		ctx.stroke()
	}

	const desform = (x: number, y: number): [number, number] => {
		const ang = simplexNoise(desAng + x * detAng, desAng + y * detAng) * p.TAU
		const des = simplexNoise(desDes + x * detDes, desDes + y * detDes) * warp
		return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
	}

	const rgba = (c: Rgb, alpha: number): string =>
		`rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha / 255})`

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	// Position in [0, 1) mapped across the whole palette
	const getColor = (v: number): Rgb => {
		const value = Math.abs(v) % 1
		const n = rgbColors.length
		const ind1 = p.floor(value * n)
		const ind2 = (ind1 + 1) % n
		const c1 = rgbColors[ind1]
		const c2 = rgbColors[ind2]
		const t = (value * n) % 1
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
		algorithmName: "oilan",
	})
}

new p5(sketch)
