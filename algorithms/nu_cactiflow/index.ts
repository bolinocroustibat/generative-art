import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { Spline, type Vec } from "../../helpers/spline.ts"

// Succulents that grow along the streamlines of a noise field. Each streamline is traced
// until it runs into another body or leaves the canvas, then drawn as a shaded tube: a dark
// and a light half on each side of its spine, ribs, rounded ends and small spines.

type Body = { points: Vec[]; r: number; color: p5.Color }
type Occupied = { x: number; y: number; r: number; line: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		const bgIndex = p.floor(p.random(colors.length))
		const background = colors[bgIndex]
		const bodyColors = colors.filter((_, i) => i !== bgIndex)
		const palette = bodyColors.length > 0 ? bodyColors : colors

		p.background(background)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()

		const bodies = traceBodies(palette)
		// Back to front: bodies lower on the canvas cover the ones behind them
		const meanY = (b: Body): number =>
			b.points.reduce((sum, q) => sum + q.y, 0) / b.points.length
		bodies.sort((a, b) => meanY(a) - meanY(b))
		for (const body of bodies) drawBody(body)
		p.pop()
	}

	const traceBodies = (palette: string[]): Body[] => {
		const u = p.height / 960
		const ox = p.random(1000)
		const oy = p.random(1000)
		const det = p.random(0.0008, 0.0022) / u
		const turns = p.random(0.6, 1.6)
		// Mostly upward growth, bent by the field
		const up = -p.HALF_PI + p.random(-0.3, 0.3)
		const angle = (x: number, y: number): number =>
			up + simplexNoise(ox + x * det, oy + y * det) * p.PI * turns

		const step = 6 * u
		const gap = 6 * u
		const cell = 80 * u
		const grid = new Map<string, Occupied[]>()
		const key = (x: number, y: number): string =>
			`${Math.floor(x / cell)},${Math.floor(y / cell)}`
		const free = (x: number, y: number, r: number, line: number): boolean => {
			const gx = Math.floor(x / cell)
			const gy = Math.floor(y / cell)
			for (let i = -1; i <= 1; i++) {
				for (let j = -1; j <= 1; j++) {
					const list = grid.get(`${gx + i},${gy + j}`)
					if (!list) continue
					for (const o of list) {
						if (o.line === line) continue
						if (Math.hypot(o.x - x, o.y - y) < o.r + r + gap) return false
					}
				}
			}
			return true
		}

		const bodies: Body[] = []
		const tries = p.round(900 * (p.width / p.height))
		for (let t = 0; t < tries; t++) {
			// Thick bodies first, thin ones fill the gaps
			const r = p.map(t, 0, tries, 34, 7) * u * p.random(0.8, 1.2)
			let x = p.random(-0.05, 1.05) * p.width
			let y = p.random(0.05, 1.1) * p.height
			if (!free(x, y, r, -1)) continue
			const points: Vec[] = [{ x, y }]
			const maxLength = p.random(8, 40) * r
			let length = 0
			while (length < maxLength) {
				const a = angle(x, y)
				const nx = x + Math.cos(a) * step
				const ny = y + Math.sin(a) * step
				if (ny < -r || nx < -0.1 * p.width || nx > 1.1 * p.width) break
				if (!free(nx, ny, r, -1)) break
				x = nx
				y = ny
				length += step
				points.push({ x, y })
			}
			if (length < 3 * r) continue
			for (const q of points) {
				const k = key(q.x, q.y)
				const o = { x: q.x, y: q.y, r, line: bodies.length }
				const list = grid.get(k)
				if (list) list.push(o)
				else grid.set(k, [o])
			}
			// Spline control points about one radius apart
			const every = Math.max(1, Math.round(r / step))
			const control = points.filter(
				(_, i) => i % every === 0 || i === points.length - 1,
			)
			bodies.push({ points: control, r, color: getRandomColor(p, palette) })
		}
		return bodies
	}

	const drawBody = (body: Body): void => {
		const { r } = body
		const spline = new Spline(body.points)
		const c2 = body.color
		const c1 = p.lerpColor(c2, p.color(0), 0.35)
		const c3 = p.lerpColor(c2, p.color(255), 0.25)
		const rib = p.lerpColor(c2, p.color(0), 0.2)

		const cc = Math.max(2, Math.floor(spline.length / Math.max(2, r * 0.5)))
		const spine: Vec[] = []
		for (let i = 0; i <= cc; i++) spine.push(spline.getPoint(i / cc))
		// Direction from the neighbouring samples, steadier than the spline's own at the ends
		const samples = spine.map((q, i) => {
			const a = spine[Math.max(0, i - 1)]
			const b = spine[Math.min(cc, i + 1)]
			return { q, a: Math.atan2(b.y - a.y, b.x - a.x) }
		})
		// Slight taper toward the growing tip
		const radius = (i: number): number => r * p.map(i, 0, cc, 1, 0.8)
		const side = (i: number, s: number, f: number): Vec => {
			const { q, a } = samples[i]
			const n = a + p.HALF_PI * s
			const rr = radius(i) * f
			return { x: q.x + Math.cos(n) * rr, y: q.y + Math.sin(n) * rr }
		}

		p.beginShape(p.TRIANGLES)
		const vert = (col: p5.Color, v: Vec): void => {
			p.fill(col)
			p.vertex(v.x, v.y)
		}
		const quad = (e: p5.Color, m: p5.Color, q: Vec[]): void => {
			vert(e, q[0])
			vert(e, q[1])
			vert(m, q[2])
			vert(e, q[0])
			vert(m, q[2])
			vert(m, q[3])
		}
		for (let i = 0; i < cc; i++) {
			const a = samples[i].q
			const b = samples[i + 1].q
			quad(c1, c2, [side(i, 1, 1), side(i + 1, 1, 1), b, a])
			quad(c3, c2, [side(i, -1, 1), side(i + 1, -1, 1), b, a])
		}
		// Rounded ends: half fans around the first and last spine points
		const cap = (i: number, dir: number): void => {
			const { q, a } = samples[i]
			const rr = radius(i)
			const steps = Math.max(6, Math.round(rr * 0.6))
			for (let k = 0; k < steps; k++) {
				const t1 = k / steps
				const t2 = (k + 1) / steps
				const a1 = a + p.HALF_PI - p.PI * t1 * dir
				const a2 = a + p.HALF_PI - p.PI * t2 * dir
				const shade = (t: number): p5.Color => p.lerpColor(c1, c3, t)
				vert(shade(t1), {
					x: q.x + Math.cos(a1) * rr,
					y: q.y + Math.sin(a1) * rr,
				})
				vert(shade(t2), {
					x: q.x + Math.cos(a2) * rr,
					y: q.y + Math.sin(a2) * rr,
				})
				vert(c2, q)
			}
		}
		cap(cc, 1)
		cap(0, -1)
		p.endShape()

		// Ribs along the body
		p.noFill()
		p.strokeWeight(Math.max(1, r * 0.06))
		p.stroke(rib)
		for (const f of [-0.55, 0, 0.55]) {
			p.beginShape()
			for (let i = 0; i <= cc; i++) {
				const s = side(i, f < 0 ? -1 : 1, Math.abs(f))
				p.vertex(s.x, s.y)
			}
			p.endShape()
		}

		// Spines: short light ticks on both edges
		p.stroke(p.lerpColor(c3, p.color(255), 0.5))
		p.strokeWeight(Math.max(0.6, r * 0.035))
		for (let i = 1; i < cc; i += 2) {
			for (const s of [-1, 1]) {
				const e = side(i, s, 0.95)
				const n = samples[i].a + p.HALF_PI * s + p.random(-0.6, 0.6)
				const l = r * p.random(0.15, 0.3)
				p.line(e.x, e.y, e.x + Math.cos(n) * l, e.y + Math.sin(n) * l)
			}
		}
		p.noStroke()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_cactiflow",
	})
}

new p5(sketch)
