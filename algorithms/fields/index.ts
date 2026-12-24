import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulate,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
// A subdivided plane seen in tilted orthographic view: each Delaunay triangle is sprinkled
// with millions of dots, then a lit, translucent sliver stands on one of its edges.
// Everything is rasterized into a pixel buffer, a few triangles per frame, back to front
// in drawing order with no depth test.
const SPACE = 960
const FRAME_BUDGET = 40

type Rgb = [number, number, number]
type Point = { x: number; y: number; z: number }
type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let job: Generator<void, void, void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		rgb = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => rgb[Math.floor(p.random(rgb.length))]
	const towardWhite = (c: Rgb, t: number): Rgb => [
		c[0] + (255 - c[0]) * t,
		c[1] + (255 - c[1]) * t,
		c[2] + (255 - c[2]) * t,
	]

	const generate = (): void => {
		job = build()
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (!job) return
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (job.next().done) {
				job = null
				p.noLoop()
				ctx.canvas.dataset.done = "true"
				return
			}
		}
	}

	function* build(): Generator<void, void, void> {
		p.randomSeed(seed)
		const density = p.pixelDensity()
		const bw = p.width * density
		const bh = p.height * density
		const unit = (p.min(p.width, p.height) / SPACE) * density
		const buffer = new Uint8ClampedArray(bw * bh * 4)
		for (let i = 3; i < buffer.length; i += 4) buffer[i] = 255

		const ax = p.PI * 0.25 + p.random(-0.2, 0.2)
		const az = p.PI * (0.25 + p.random(-0.1, 0.1))
		const zoom = 2.2
		const cx = Math.cos(ax)
		const sx = Math.sin(ax)
		const cz = Math.cos(az)
		const sz = Math.sin(az)
		// Model space to eye space: scale, rotate around Z, then around X
		const toEye = (x: number, y: number, z: number): Point => {
			const x1 = (x * cz - y * sz) * zoom
			const y1 = (x * sz + y * cz) * zoom
			const z1 = z * zoom
			return { x: x1, y: y1 * cx - z1 * sx, z: y1 * sx + z1 * cx }
		}
		const toPixel = (e: Point): { x: number; y: number } => ({
			x: bw / 2 + e.x * unit,
			y: bh / 2 + e.y * unit,
		})

		// Lighting: ambient 220, a faint blue light and a warm light, both directional
		const lights: { color: Rgb; dir: Point }[] = [
			{ color: [10, 20, 30], dir: { x: 0, y: -0.5, z: -1 } },
			{ color: [180, 160, 160], dir: { x: -0.8, y: 0.5, z: -1 } },
		]
		const shade = (fill: Rgb, normal: Point): Rgb => {
			const out: Rgb = [
				fill[0] * (220 / 255),
				fill[1] * (220 / 255),
				fill[2] * (220 / 255),
			]
			for (const light of lights) {
				const len = Math.hypot(light.dir.x, light.dir.y, light.dir.z)
				const lambert = Math.max(
					0,
					-(
						normal.x * light.dir.x +
						normal.y * light.dir.y +
						normal.z * light.dir.z
					) / len,
				)
				for (let c = 0; c < 3; c++)
					out[c] += (fill[c] * light.color[c] * lambert) / 255
			}
			return out
		}

		const plot = (x: number, y: number, c: Rgb): void => {
			const u = Math.floor(x)
			const v = Math.floor(y)
			if (u < 0 || v < 0 || u >= bw || v >= bh) return
			const idx = (v * bw + u) * 4
			buffer[idx] = c[0]
			buffer[idx + 1] = c[1]
			buffer[idx + 2] = c[2]
		}

		// Flat triangle with alpha blending, sampled at pixel centers
		const fillTriangle = (
			a: { x: number; y: number },
			b: { x: number; y: number },
			c: { x: number; y: number },
			col: Rgb,
			alpha: number,
		): void => {
			const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
			if (Math.abs(area) < 1e-6) return
			const minX = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)))
			const maxX = Math.min(bw - 1, Math.ceil(Math.max(a.x, b.x, c.x)))
			const minY = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)))
			const maxY = Math.min(bh - 1, Math.ceil(Math.max(a.y, b.y, c.y)))
			const sign = area > 0 ? 1 : -1
			for (let v = minY; v <= maxY; v++) {
				const py = v + 0.5
				for (let u = minX; u <= maxX; u++) {
					const px = u + 0.5
					const w0 =
						((b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x)) * sign
					const w1 =
						((c.x - b.x) * (py - b.y) - (c.y - b.y) * (px - b.x)) * sign
					const w2 =
						((a.x - c.x) * (py - c.y) - (a.y - c.y) * (px - c.x)) * sign
					if (w0 < 0 || w1 < 0 || w2 < 0) continue
					const idx = (v * bw + u) * 4
					buffer[idx] += (col[0] - buffer[idx]) * alpha
					buffer[idx + 1] += (col[1] - buffer[idx + 1]) * alpha
					buffer[idx + 2] += (col[2] - buffer[idx + 2]) * alpha
				}
			}
		}

		// Plane split into rectangles, favoring the older half of the list
		const rects: Rect[] = [
			{ x: -SPACE * 0.5, y: -SPACE * 0.5, w: SPACE, h: SPACE },
		]
		for (let i = 0; i < 290; i++) {
			const r = rects[Math.floor(p.random(rects.length * 0.5))]
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
			rects.splice(rects.indexOf(r), 1)
		}
		const points = rects.map((r) => {
			p.random(1)
			return { x: r.x + r.w * 0.5, y: r.y + r.h * 0.5 }
		})

		const image = new ImageData(buffer, bw, bh)
		let count = 0
		const dotSize = Math.max(1, Math.round(0.2 * zoom * unit))
		for (const [ia, ib, ic] of triangulate(points)) {
			const a = points[ia]
			const b = points[ib]
			const c = points[ic]
			const d1 = Math.hypot(a.x - b.x, a.y - b.y)
			const d2 = Math.hypot(b.x - c.x, b.y - c.y)
			const d3 = Math.hypot(c.x - a.x, c.y - a.y)
			const area =
				Math.sqrt(
					Math.max(
						0,
						(d1 + d2 + d3) * (-d1 + d2 + d3) * (d1 - d2 + d3) * (d1 + d2 - d3),
					),
				) / 4
			const cc = Math.floor(area) * 5 * (1 + Math.floor(p.random(4)))
			const dotColor = towardWhite(rcol(), p.random(1))
			for (let j = 0; j < cc; j++) {
				// Random point in the triangle, biased toward the first corner
				const r1 = p.random(1) * p.random(1)
				const r2 = p.random(1) * p.random(1)
				const s1 = Math.sqrt(r1)
				const x = a.x * (1 - s1) + b.x * (1 - r2) * s1 + c.x * r2 * s1
				const y = a.y * (1 - s1) + b.y * (1 - r2) * s1 + c.y * r2 * s1
				const q = toPixel(toEye(x, y, 0))
				if (dotSize === 1) plot(q.x, q.y, dotColor)
				else
					for (let v = 0; v < dotSize; v++)
						for (let u = 0; u < dotSize; u++)
							plot(q.x + u - dotSize / 2, q.y + v - dotSize / 2, dotColor)
			}

			// A sliver: three triangles leaning from edge a-b, lit from its own normal
			const wallColor = towardWhite(rcol(), p.random(1))
			const wallAlpha = p.random(200) / 255
			const sliver: [Point, Point, Point][] = [
				[
					{ ...a, z: 4 },
					{ ...b, z: 4 },
					{ ...c, z: 0 },
				],
				[
					{ ...a, z: 4 },
					{ ...b, z: 4 },
					{ ...b, z: 0 },
				],
				[
					{ ...a, z: 4 },
					{ ...b, z: 4 },
					{ ...a, z: 0 },
				],
			]
			for (const tri of sliver) {
				const e = tri.map((v) => toEye(v.x, v.y, v.z))
				const ux = e[1].x - e[0].x
				const uy = e[1].y - e[0].y
				const uz = e[1].z - e[0].z
				const vx = e[2].x - e[0].x
				const vy = e[2].y - e[0].y
				const vz = e[2].z - e[0].z
				let n: Point = {
					x: uy * vz - uz * vy,
					y: uz * vx - ux * vz,
					z: ux * vy - uy * vx,
				}
				const len = Math.hypot(n.x, n.y, n.z)
				if (len === 0) continue
				n = { x: n.x / len, y: n.y / len, z: n.z / len }
				// Lit on both sides: use the side facing the viewer
				if (n.z < 0) n = { x: -n.x, y: -n.y, z: -n.z }
				const lit = shade(wallColor, n)
				fillTriangle(
					toPixel(e[0]),
					toPixel(e[1]),
					toPixel(e[2]),
					lit,
					wallAlpha,
				)
			}

			// Shows progress now and then
			if (++count % 20 === 0) ctx.putImageData(image, 0, 0)
			yield
		}

		ctx.putImageData(image, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "fields",
	})
}

new p5(sketch)
