import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { fit960 } from "../../helpers/stamp.ts"

type Rect = { x: number; y: number; w: number; h: number }
type Mat3 = number[]

// Wireframe boxes in perspective, added together on black.
// Drawn in a 960 x 960 space, scaled to the canvas; the boxes are projected by hand
// (60 degree perspective camera looking at the center) and stroked on the 2D canvas
// with additive blending, without depth test.
const W = 960
const H = 960
const EYE_Z = (H * 0.5) / Math.tan(Math.PI / 6)
const SCALE = 1.9

const multiply = (a: Mat3, b: Mat3): Mat3 => {
	const out: Mat3 = new Array(9)
	for (let r = 0; r < 3; r++) {
		for (let c = 0; c < 3; c++) {
			out[r * 3 + c] =
				a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]
		}
	}
	return out
}

const rotX = (a: number): Mat3 => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return [1, 0, 0, 0, c, -s, 0, s, c]
}
const rotY = (a: number): Mat3 => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return [c, 0, s, 0, 1, 0, -s, 0, c]
}
const rotZ = (a: number): Mat3 => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return [c, -s, 0, s, c, 0, 0, 0, 1]
}

const CORNERS = [
	[-1, -1, -1],
	[1, -1, -1],
	[1, 1, -1],
	[-1, 1, -1],
	[-1, -1, 1],
	[1, -1, 1],
	[1, 1, 1],
	[-1, 1, 1],
]
const EDGES = [
	[0, 1],
	[1, 2],
	[2, 3],
	[3, 0],
	[4, 5],
	[5, 6],
	[6, 7],
	[7, 4],
	[0, 4],
	[1, 5],
	[2, 6],
	[3, 7],
]

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		generate()
	}

	let job: Generator<void> | null = null

	// Draws a slice of the job each frame until it is done
	p.draw = (): void => {
		if (!job) return
		p.push()
		fit960(p)
		ctx.globalCompositeOperation = "lighter"
		const start = performance.now()
		while (performance.now() - start < 40) {
			if (job.next().done) {
				job = null
				ctx.canvas.dataset.done = "true"
				p.noLoop()
				break
			}
		}
		ctx.globalCompositeOperation = "source-over"
		p.pop()
	}

	const box = (
		tx: number,
		ty: number,
		m: Mat3,
		w: number,
		h: number,
		d: number,
	): void => {
		const projected = CORNERS.map(([cx, cy, cz]) => {
			const lx = cx * w * 0.5
			const ly = cy * h * 0.5
			const lz = cz * d * 0.5
			const x = SCALE * (tx + m[0] * lx + m[1] * ly + m[2] * lz)
			const y = SCALE * (ty + m[3] * lx + m[4] * ly + m[5] * lz)
			const z = SCALE * (m[6] * lx + m[7] * ly + m[8] * lz)
			const f = EYE_Z / Math.max(EYE_Z - z, 1)
			return [W * 0.5 + x * f, H * 0.5 + y * f]
		})
		ctx.beginPath()
		for (const [a, b] of EDGES) {
			ctx.moveTo(projected[a][0], projected[a][1])
			ctx.lineTo(projected[b][0], projected[b][1])
		}
		ctx.stroke()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const rects: Rect[] = [{ x: 0, y: 0, w: W * 0.5, h: H * 0.5 }]
		for (let i = 0; i < 120; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			const w = r.w * 0.5
			const h = r.h * 0.5
			rects.push({ x: r.x - r.w * 0.25, y: r.y - r.h * 0.25, w, h })
			rects.push({ x: r.x + r.w * 0.25, y: r.y - r.h * 0.25, w, h })
			rects.push({ x: r.x + r.w * 0.25, y: r.y + r.h * 0.25, w, h })
			rects.push({ x: r.x - r.w * 0.25, y: r.y + r.h * 0.25, w, h })
		}

		job = drawBoxes(rects)
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	function* drawBoxes(rects: Rect[]): Generator<void> {
		const rot = 0.1 * p.random(0.8, 14)
		for (const r of rects) {
			if (p.random(1) < 0.22) continue
			const d = Math.min(r.w, r.h) * 0.8
			const tx = r.x + d * p.random(-0.5, 0.5) * p.random(1)
			const ty = r.y + d * p.random(-0.5, 0.5) * p.random(1)
			const dg = p.floor(p.random(p.random(1), 1.6)) * p.random(30, 80)
			const db = p.floor(p.random(1.2)) * 50

			yield
			let m: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1]
			for (let j = 0; j < d * 2.2; j++) {
				ctx.lineWidth = p.random(0.1, 0.2) * SCALE
				m = multiply(m, rotX(p.random(-rot, rot)))
				m = multiply(m, rotY(p.random(-rot, rot)))
				m = multiply(m, rotZ(p.random(-rot, rot)))
				ctx.strokeStyle = `rgba(255,${22 + dg},${5 + db},${p.random(4, 16) / 255})`
				box(
					tx,
					ty,
					m,
					r.w * p.random(0.1, 0.2),
					r.h * p.random(0.1, 0.2),
					d * p.random(0.1, 0.2),
				)
				if (p.random(1) < 0.3) box(tx, ty, m, r.w, r.h, d)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "solele",
	})
}

new p5(sketch)
