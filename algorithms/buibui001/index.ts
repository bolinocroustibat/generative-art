import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled with the canvas height.
const SPACE = 960

type Rect = { x: number; y: number; w: number; h: number }
type Segment = [number, number, number, number, number, number]
type Quad = { color: p5.Color; points: [number, number, number][] }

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
		p.background(0)

		const fov = p.PI / p.random(1.3, 1.4)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 100)

		p.ambientLight(200, 190, 180)
		p.directionalLight(50, 60, 70, 0.3, 0, -1)

		const k = p.height / SPACE
		const mr = p.random(0.3)
		p.push()
		p.translate(0, 0, 380 * k)
		p.rotateX(p.random(-mr, mr))
		p.rotateY(p.random(-mr, mr))
		p.rotateZ(p.random(p.TWO_PI))
		p.scale(1.3 * k)

		const rects: Rect[] = [{ x: 0, y: 0, w: SPACE * 2.8, h: SPACE * 2.8 }]
		for (let i = 0; i < 800; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			if (r.w < 4 || r.h < 4) continue
			const w = r.w * 0.5
			const h = r.h * 0.5
			rects.push({ x: r.x - r.w * 0.25, y: r.y - r.h * 0.25, w, h })
			rects.push({ x: r.x + r.w * 0.25, y: r.y - r.h * 0.25, w, h })
			rects.push({ x: r.x + r.w * 0.25, y: r.y + r.h * 0.25, w, h })
			rects.push({ x: r.x - r.w * 0.25, y: r.y + r.h * 0.25, w, h })
			rects.splice(ind, 1)
		}

		p.strokeWeight(0.8)
		p.stroke(0, 50)
		const quads: Quad[] = []
		for (const r of rects) {
			p.push()
			p.translate(r.x, r.y)
			const aw = 0.4 + p.floor(p.random(2)) * 0.6
			const ah = 0.4 + p.floor(p.random(2)) * 0.6
			const d = p.min(p.min(r.w, r.h), 200)
			p.noFill()
			p.box(r.w, r.h, d)
			const color = getColor()
			p.fill(color)
			piras(quads, color, r.x, r.y, r.w, d, aw, ah)
			p.box(r.w * p.random(0.01, 0.02), r.h * 0.98, d * 0.98)
			p.box(r.w * 0.98, r.h * p.random(0.01, 0.02), d * 0.98)

			p.translate(0, 0, d + d * 0.02)
			p.box(r.w * aw * 0.9, r.h * ah * 0.9, d * 0.04)

			p.translate(0, 0, d * 0.12)
			p.box(d * 0.04, d * 0.04, d * 0.2)
			p.pop()
		}
		drawQuads(quads)

		const segments: Segment[] = []
		p.fill(0)
		for (const r of rects) {
			const d = p.min(p.min(r.w, r.h), 200)
			const z = d * 1.14
			grid(segments, r.x, r.y, z, d * 0.3, d * 0.3, 10)
			segments.push([r.x, r.y, z, r.x, r.y, z + 40])

			const top = z + 40
			p.push()
			p.translate(r.x, r.y, top)
			p.box(1)
			p.pop()

			segments.push([r.x - 4, r.y, top, r.x + 4, r.y, top])
			segments.push([r.x, r.y - 4, top, r.x, r.y + 4, top])
			const mm = p.min(p.min(r.w, r.h) * 0.5, 8)
			square(segments, r.x, r.y, top, mm)
			square(segments, r.x, r.y, top, mm * 1.8)
		}
		drawSegments(segments)
		p.pop()
	}

	const square = (
		segments: Segment[],
		x: number,
		y: number,
		z: number,
		s: number,
	): void => {
		const m = s * 0.5
		segments.push([x - m, y - m, z, x + m, y - m, z])
		segments.push([x + m, y - m, z, x + m, y + m, z])
		segments.push([x + m, y + m, z, x - m, y + m, z])
		segments.push([x - m, y + m, z, x - m, y - m, z])
	}

	const grid = (
		segments: Segment[],
		x: number,
		y: number,
		z: number,
		w: number,
		h: number,
		cc: number,
	): void => {
		for (let i = 0; i <= cc; i++) {
			const v = i / cc - 0.5
			segments.push([x - w * 0.5, y + h * v, z, x + w * 0.5, y + h * v, z])
			segments.push([x + w * v, y - h * 0.5, z, x + w * v, y + h * 0.5, z])
		}
	}

	const drawSegments = (segments: Segment[]): void => {
		p.beginShape(p.LINES)
		for (const s of segments) {
			p.vertex(s[0], s[1], s[2])
			p.vertex(s[3], s[4], s[5])
		}
		p.endShape()
	}

	// A frustum on a square base: the base side follows the rect width.
	const piras = (
		quads: Quad[],
		color: p5.Color,
		x: number,
		y: number,
		w: number,
		d: number,
		aw: number,
		ah: number,
	): void => {
		const mw = w * 0.5
		const mh = w * 0.5
		const b: [number, number, number][] = [
			[x - mw, y - mh, 0],
			[x + mw, y - mh, 0],
			[x + mw, y + mh, 0],
			[x - mw, y + mh, 0],
		]
		const t: [number, number, number][] = [
			[x - mw * aw, y - mh * ah, d],
			[x + mw * aw, y - mh * ah, d],
			[x + mw * aw, y + mh * ah, d],
			[x - mw * aw, y + mh * ah, d],
		]
		quads.push({ color, points: b })
		for (let i = 0; i < 4; i++) {
			const j = (i + 1) % 4
			quads.push({ color, points: [b[i], b[j], t[j], t[i]] })
		}
		quads.push({ color, points: t })
	}

	const drawQuads = (quads: Quad[]): void => {
		p.beginShape(p.QUADS)
		for (const q of quads) {
			const [a, b, c] = q.points
			const n = p5.Vector.cross(
				p.createVector(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
				p.createVector(c[0] - a[0], c[1] - a[1], c[2] - a[2]),
			).normalize()
			p.fill(q.color)
			for (const v of q.points) {
				p.normal(n.x, n.y, n.z)
				p.vertex(v[0], v[1], v[2])
			}
		}
		p.endShape()
	}

	const getColor = (): p5.Color => {
		const v = p.random(colors.length) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, v % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "buibui001",
	})
}

new p5(sketch)
