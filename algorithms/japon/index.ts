import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulate,
} from "../../helpers/index.ts"

type Disc = { x: number; y: number; z: number }
type DotDisc = {
	x: number
	y: number
	s: number
	color: [number, number, number, number]
	state: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	let pending = false
	let unit = 1
	let discs: DotDisc[] = []
	// The drawing runs in the first frame after a request
	p.draw = (): void => {
		if (!pending) return
		pending = false
		discs = []
		render()
		stipple()
		ctx.canvas.dataset.done = "true"
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const rgbaArray = (
		hex: string,
		alpha: number,
	): [number, number, number, number] => {
		const c = p.color(hex)
		return [p.red(c), p.green(c), p.blue(c), alpha]
	}

	const rgba = (hex: string, alpha: number): string => {
		const c = p.color(hex)
		return `rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`
	}

	const generate = (): void => {
		ctx.canvas.dataset.done = "false"
		pending = true
	}

	const render = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())

		// Drawn in a 960 x 960 space, scaled to the canvas
		unit = p.min(p.width, p.height) / 960
		const W = p.width / unit
		const H = p.height / unit
		p.push()
		p.scale(unit)

		const points: Disc[] = []
		for (let i = 0; i < 1000; i++) {
			const x = p.random(-100, W + 100)
			const y = p.random(-100, H + 100)
			const s = 960 * 0.4 * p.sqrt(p.random(1))
			const blocked = points.some(
				(o) => Math.hypot(x - o.x, y - o.y) < (s + o.z) * 0.2,
			)
			if (!blocked) points.push({ x, y, z: s })
		}

		const pelos: Disc[] = []
		const grid = new Map<string, Disc[]>()
		for (let i = 0; i < 10000; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = 960 * 0.002 * p.sqrt(p.random(1))
			let blocked = points.some(
				(o) => Math.hypot(x - o.x, y - o.y) < (s + o.z) * 0.5 * 0.4,
			)
			// Hairs closer than 2 units never touch: only neighbouring grid cells matter
			const gx = Math.floor(x / 2)
			const gy = Math.floor(y / 2)
			for (let oy = gy - 1; oy <= gy + 1 && !blocked; oy++) {
				for (let ox = gx - 1; ox <= gx + 1 && !blocked; ox++) {
					const cell = grid.get(`${ox},${oy}`)
					if (cell)
						blocked = cell.some(
							(o) => Math.hypot(x - o.x, y - o.y) < (s + o.z) * 0.5,
						)
				}
			}
			if (!blocked) {
				const pelo = { x, y, z: s }
				pelos.push(pelo)
				const key = `${gx},${gy}`
				const cell = grid.get(key)
				if (cell) cell.push(pelo)
				else grid.set(key, [pelo])
			}
		}

		// Little hairs bent along a noise field
		const desAng = p.random(10000)
		const detAng = p.random(0.004, 0.009)
		p.noiseDetail(2)
		for (const q of pelos) {
			ctx.fillStyle = "#000"
			ctx.beginPath()
			ctx.arc(q.x, q.y, q.z * 0.5, 0, Math.PI * 2)
			ctx.fill()
			const r = p.random(5, 8) * 0.9
			const ang =
				p.noise(desAng + q.x * detAng, desAng + q.y * detAng) * p.TWO_PI * 2
			lineSine(
				q.x,
				q.y,
				p.HALF_PI,
				q.x + p.cos(ang) * r,
				q.y + p.sin(ang) * r,
				p.TWO_PI * 2,
				0.4,
			)
		}

		const triangles = triangulate(points)
		const centris: Disc[] = []
		p.stroke(0, 30)
		p.noFill()
		for (const [a, b, c] of triangles) {
			const p1 = points[a]
			const p2 = points[b]
			const p3 = points[c]
			p.triangle(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y)
			centris.push({
				x: (p1.x + p2.x + p3.x) / 3,
				y: (p1.y + p2.y + p3.y) / 3,
				z: 0,
			})
		}

		p.noStroke()
		for (const q of centris) {
			p.fill(0, 40)
			p.ellipse(q.x, q.y, 10, 10)
			p.fill(0)
			p.ellipse(q.x, q.y, 4, 4)
		}

		for (const [a, b, c] of triangulate(centris)) {
			if (p.random(1) < 0.5) continue
			const p1 = centris[a]
			const p2 = centris[b]
			const p3 = centris[c]
			const col = rcol()
			ctx.fillStyle = rgba(col, p.random(255))
			trianglePath(p1, p2, p3)
			ctx.fill()
			// Shade rising from the edge p1-p2 toward p3
			const ex = p2.x - p1.x
			const ey = p2.y - p1.y
			const len2 = ex * ex + ey * ey || 1
			const t = ((p3.x - p1.x) * ex + (p3.y - p1.y) * ey) / len2
			const gradient = ctx.createLinearGradient(
				p1.x + ex * t,
				p1.y + ey * t,
				p3.x,
				p3.y,
			)
			gradient.addColorStop(0, "rgba(0, 0, 0, 0)")
			gradient.addColorStop(1, `rgba(0, 0, 0, ${60 / 255})`)
			ctx.fillStyle = gradient
			trianglePath(p1, p2, p3)
			ctx.fill()
		}

		for (const q of points) {
			p.noStroke()
			p.fill(255, 110)
			p.ellipse(q.x, q.y, q.z * 0.4, q.z * 0.4)
			p.fill("#FFFFCD")
			p.ellipse(q.x, q.y, q.z * 0.34, q.z * 0.34)
			q.z *= p.random(0.6, 1)
			discs.push({
				x: q.x,
				y: q.y,
				s: q.z * 0.2,
				color: rgbaArray(rcol(), 200),
				state: p.floor(p.random(4294967296)),
			})
			discs.push({
				x: q.x,
				y: q.y,
				s: q.z * 0.1,
				color: [0, 0, 0, 80],
				state: p.floor(p.random(4294967296)),
			})
		}
		p.pop()
	}

	const trianglePath = (a: Disc, b: Disc, c: Disc): void => {
		ctx.beginPath()
		ctx.moveTo(a.x, a.y)
		ctx.lineTo(b.x, b.y)
		ctx.lineTo(c.x, c.y)
		ctx.closePath()
	}

	// Wavy line from (x1, y1) to (x2, y2)
	const lineSine = (
		x1: number,
		y1: number,
		a1: number,
		x2: number,
		y2: number,
		a2: number,
		s: number,
	): void => {
		const res = p.floor(p.dist(x1, y1, x2, y2) + 2) * 2
		const ang = p.atan2(y2 - y1, x2 - x1)
		const dx = p.cos(ang - p.HALF_PI)
		const dy = p.sin(ang - p.HALF_PI)
		ctx.strokeStyle = "rgba(0, 0, 0, 0.314)"
		ctx.lineWidth = 1
		ctx.beginPath()
		for (let i = 0; i <= res; i++) {
			const t = i / res
			const aa = Math.cos(a1 + (a2 - a1) * t) * s * t
			const xx = x1 + (x2 - x1) * t + aa * dx
			const yy = y1 + (y2 - y1) * t + aa * dy
			if (i === 0) ctx.moveTo(xx, yy)
			else ctx.lineTo(xx, yy)
		}
		ctx.stroke()
	}

	// Discs of scattered square dots, blended straight into the pixel buffer
	const stipple = (): void => {
		const density = p.pixelDensity()
		const scale = unit * density
		const bw = ctx.canvas.width
		const bh = ctx.canvas.height
		const image = ctx.getImageData(0, 0, bw, bh)
		const data = image.data
		for (const { x, y, s, color, state: seedState } of discs) {
			const r = s * 0.5
			const cc = p.floor((r * 0.5) ** 2 * p.PI) * 20
			const [cr, cg, cb, ca] = color
			const alpha = ca / 255
			let state = seedState
			const rand = (): number => {
				state = (state + 0x6d2b79f5) | 0
				let t = Math.imul(state ^ (state >>> 15), 1 | state)
				t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
				return ((t ^ (t >>> 14)) >>> 0) / 4294967296
			}
			for (let i = 0; i < cc; i++) {
				const aa = rand() * Math.PI * 2
				const rr = Math.sqrt(rand()) * r
				// A 1 x 1 dot in drawing units
				const x0 = Math.round((x + Math.cos(aa) * rr - 0.5) * scale)
				const y0 = Math.round((y + Math.sin(aa) * rr - 0.5) * scale)
				const x1 = Math.max(x0 + 1, Math.round(x0 + scale))
				const y1 = Math.max(y0 + 1, Math.round(y0 + scale))
				for (let py = Math.max(0, y0); py < Math.min(bh, y1); py++) {
					for (let px = Math.max(0, x0); px < Math.min(bw, x1); px++) {
						const k = (py * bw + px) * 4
						data[k] += (cr - data[k]) * alpha
						data[k + 1] += (cg - data[k + 1]) * alpha
						data[k + 2] += (cb - data[k + 2]) * alpha
					}
				}
			}
		}
		ctx.putImageData(image, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "japon",
	})
}

new p5(sketch)
