import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Tri = { x: number; y: number; s: number; a: number }

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 30

const sketch = (p: p5) => {
	let seed: number
	let work: Generator<void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	// The dots are drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (!work) return
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (work.next().done) {
				work = null
				p.noLoop()
				;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done =
					"true"
				return
			}
		}
	}

	const generate = (): void => {
		;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done =
			"false"
		work = render()
		p.loop()
	}

	// A hexagon of triangles, recursively split, each filled with a halftone of dots
	function* render(): Generator<void> {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// The original was 960 x 960
		const unit = p.min(p.width, p.height) / 960

		p.background(255)
		const cx = p.width / 2 + p.random(-50, 50) * unit
		const cy = p.height / 2 + p.random(-50, 50) * unit
		const rot = p.random(p.TWO_PI)
		const cosR = Math.cos(rot)
		const sinR = Math.sin(rot)
		const place = (): void => {
			p.resetMatrix()
			p.translate(cx, cy)
			p.rotate(rot)
		}
		place()

		let tris: Tri[] = []
		const span = p.max(p.width, p.height)
		for (let k = 0; k < 6; k++) {
			const ss = span * p.random(1.8, 2.4)
			const da = p.TWO_PI / 6
			const ang = da * k - p.PI / 6
			const rr = ss * 0.25
			tris.push({
				x: Math.cos(ang) * rr,
				y: Math.sin(ang) * rr,
				s: ss * 0.5,
				a: da * (k + 0.5),
			})
		}

		const sub = p.floor(p.random(1, 140))
		for (let k = 0; k < sub; k++) {
			const ind = p.floor(p.random(tris.length * p.random(1)))
			const aux = subdivide(tris[ind])
			tris = tris.concat(aux)
			tris.splice(ind, 1)
		}

		// Dots beyond the canvas are skipped; they would not show
		const margin = 10 * unit
		const halfDiag = Math.hypot(p.width, p.height) / 2 + margin

		p.noStroke()
		for (const t of tris) {
			const { x, y, a } = t
			const sep = p.random(1, 8) * unit
			const ss = sep * p.random(0.7, 0.9)
			const det = p.random(0.002) / unit
			const s = t.s - sep * 0.5
			const r = s * 0.5
			const da = p.TWO_PI / 3
			const p1: [number, number] = [x + Math.cos(a) * r, y + Math.sin(a) * r]
			const p2: [number, number] = [
				x + Math.cos(a + da) * r,
				y + Math.sin(a + da) * r,
			]
			const p3: [number, number] = [
				x + Math.cos(a + da * 2) * r,
				y + Math.sin(a + da * 2) * r,
			]

			let fillColor = 0
			p.fill(0)
			if (p.random(1) < 0.5) {
				p.fill(0)
				showTri(t)
				fillColor = 255
				p.fill(255)
			}
			// Skip triangles entirely off the canvas
			if (
				Math.hypot(
					cx + x * cosR - y * sinR - p.width / 2,
					cy + x * sinR + y * cosR - p.height / 2,
				) -
					r >
				halfDiag
			)
				continue
			const dh = Math.sqrt(3) * sep * 0.5
			const cw = p.floor(r / dh)
			const ch = p.floor(r / sep)
			const ca = Math.cos(a)
			const sa = Math.sin(a)
			const cb = Math.cos(a + p.HALF_PI)
			const sb = Math.sin(a + p.HALF_PI)
			for (let dy = -cw; dy <= cw; dy++) {
				const dd = dy % 2 === 0 ? 0 : sep * 0.5
				for (let dx = -ch; dx <= ch; dx++) {
					const xx = x + ca * (dx * sep + dd) + cb * (dy * dh)
					const yy = y + sa * (dx * sep + dd) + sb * (dy * dh)
					const sx = cx + xx * cosR - yy * sinR
					const sy = cy + xx * sinR + yy * cosR
					if (
						sx < -margin ||
						sy < -margin ||
						sx > p.width + margin ||
						sy > p.height + margin
					)
						continue
					if (!pointInTriangle(xx, yy, p1, p2, p3)) continue
					const sss = 0.1 * unit + ss * p.noise(xx * det, yy * det)
					p.circle(xx, yy, sss)
				}
				yield
				place()
				p.fill(fillColor)
			}
		}
		p.resetMatrix()
	}

	const sign = (
		ax: number,
		ay: number,
		b: [number, number],
		c: [number, number],
	): number => (ax - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (ay - c[1])

	const pointInTriangle = (
		x: number,
		y: number,
		v1: [number, number],
		v2: [number, number],
		v3: [number, number],
	): boolean => {
		const b1 = sign(x, y, v1, v2) < 0
		const b2 = sign(x, y, v2, v3) < 0
		const b3 = sign(x, y, v3, v1) < 0
		return b1 === b2 && b2 === b3
	}

	const showTri = (t: Tri): void => {
		const r = t.s * 0.5
		const da = p.TWO_PI / 3
		p.beginShape()
		for (let i = 0; i < 3; i++) {
			const ang = da * i + t.a
			p.vertex(t.x + Math.cos(ang) * r, t.y + Math.sin(ang) * r)
		}
		p.endShape(p.CLOSE)
	}

	const subdivide = (t: Tri): Tri[] => {
		const r = t.s * 0.5
		const aux: Tri[] = [
			{ x: t.x, y: t.y, s: t.s * 0.5, a: (t.a + p.PI) % p.TWO_PI },
		]
		const da = p.TWO_PI / 3
		for (let i = 0; i < 3; i++) {
			const ang = (da * i + t.a) % p.TWO_PI
			aux.push({
				x: t.x + Math.cos(ang) * r * 0.5,
				y: t.y + Math.sin(ang) * r * 0.5,
				s: r,
				a: t.a,
			})
		}
		return aux
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "dottriangles",
	})
}

new p5(sketch)
