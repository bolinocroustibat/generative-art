import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { hexToRgb, PointBatch } from "../../helpers/pointBatch.ts"

// A cube split into octants (parents sometimes dropped), seen in isometric view. Each piece
// is a cloud of faint additive points crowded toward its faces and edges.
// Drawn in a 960 x 960 space scaled to the canvas.

type Cube = { x: number; y: number; z: number; w: number; h: number; d: number }

// Points drawn at most; beyond it each point gets proportionally more light
const MAX_POINTS = 6000000

const sketch = (p: p5) => {
	let seed: number
	let colors: [number, number, number][] = []
	let steps: Generator<void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = (await getColorPalette()).map(hexToRgb)
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): [number, number, number] =>
		colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		steps = paint()
		;(
			(p.drawingContext as WebGLRenderingContext).canvas as HTMLCanvasElement
		).dataset.done = "false"
		p.loop()
	}

	// Plans the cubes, then yields every so many points so the work spreads over frames
	function* paint(): Generator<void> {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const scale = p.min(p.width, p.height) / 960
		const density = p.pixelDensity()
		p.background("#04000F")

		const s = 960 * 1.2
		const cubes: Cube[] = [{ x: 0, y: 0, z: 0, w: s, h: s, d: s }]
		const sub = p.floor(p.random(10, 60) * 10)
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(cubes.length * p.random(0.8, 1)))
			const c = cubes[ind]
			const mw1 = c.w * p.random(0.5, 0.5)
			const mw2 = c.w - mw1
			const mh1 = c.h * p.random(0.5, 0.5)
			const mh2 = c.h - mh1
			const md1 = c.d * p.random(0.5, 0.5)
			const md2 = c.d - md1
			for (const [sz, dz] of [
				[-md1 * 0.5, md1],
				[md2 * 0.5, md2],
			]) {
				cubes.push({
					x: c.x - mw1 * 0.5,
					y: c.y - mh1 * 0.5,
					z: c.z + sz,
					w: mw1,
					h: mh1,
					d: dz,
				})
				cubes.push({
					x: c.x + mw2 * 0.5,
					y: c.y - mh1 * 0.5,
					z: c.z + sz,
					w: mw2,
					h: mh1,
					d: dz,
				})
				cubes.push({
					x: c.x - mw1 * 0.5,
					y: c.y + mh2 * 0.5,
					z: c.z + sz,
					w: mw1,
					h: mh2,
					d: dz,
				})
				cubes.push({
					x: c.x + mw2 * 0.5,
					y: c.y + mh2 * 0.5,
					z: c.z + sz,
					w: mw2,
					h: mh2,
					d: dz,
				})
			}
			if (p.random(1) < 0.5) cubes.splice(ind, 1)
		}

		// Planned point counts, so the total can be thinned to MAX_POINTS
		const plan: { c: Cube; count: number }[] = []
		let total = 0
		for (const c of cubes) {
			if (p.random(1) < 0.3) continue
			const count = Math.floor(c.w * c.h * c.d * 0.01 * p.random(1, 2))
			plan.push({ c, count })
			total += count
		}
		const keep = Math.min(1, MAX_POINTS / Math.max(1, total))

		// Isometric view: rotate around Y by 45 degrees, then tilt around X
		const ay = p.radians(45)
		const ax = -Math.atan(Math.sin(p.radians(45)))
		const cy = Math.cos(ay)
		const sy = Math.sin(ay)
		const cx = Math.cos(ax)
		const sx = Math.sin(ax)
		const halfW = p.width / 2 / scale
		const halfH = p.height / 2 / scale

		const gl = p.drawingContext as WebGLRenderingContext
		const canvas = gl.canvas as HTMLCanvasElement
		const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
		const batch = new PointBatch(gl, identity, "add")
		let sinceYield = 0

		const corner = (): number => 0.5 * (p.floor(p.random(2)) * 2 - 1)
		yield
		for (const { c, count } of plan) {
			const col = rcol()
			const alpha = p.random(30)
			const dd = p.random(p.random(0.3, 0.5), p.random(0.5, 0.95))
			const n = Math.round(count * keep)
			for (let k = 0; k < n; k++) {
				const weight = p.random(0.2, 1.2) * scale * density
				const rnd = p.floor(p.random(3))
				let xx = corner()
				xx *=
					rnd !== 0
						? p.random(p.random(dd, 1), 1)
						: p.random(p.random(0.1, 1), 1)
				let yy = corner()
				yy *=
					rnd !== 1
						? p.random(p.random(dd, 1), 1)
						: p.random(p.random(0.1, 1), 1)
				let zz = corner()
				zz *=
					rnd !== 2
						? p.random(p.random(dd, 1), 1)
						: p.random(p.random(0.1, 1), 1)
				const x = c.x + xx * c.w
				const y = c.y + yy * c.h
				const z = c.z + zz * c.d
				const x1 = x * cy + z * sy
				const z1 = -x * sy + z * cy
				const y2 = y * cx - z1 * sx
				// Sub-pixel points keep their coverage as alpha
				const size = Math.max(1, weight)
				const a = Math.min(255, (alpha * Math.min(1, weight * weight)) / keep)
				batch.add(x1 / halfW, -y2 / halfH, 0, size, col[0], col[1], col[2], a)
				if (++sinceYield >= 100000) {
					batch.flush()
					sinceYield = 0
					yield
				}
			}
		}
		batch.flush()
		canvas.dataset.done = "true"
	}

	p.draw = (): void => {
		if (!steps) return
		const start = performance.now()
		while (performance.now() - start < 40) {
			if (steps.next().done) {
				steps = null
				p.noLoop()
				return
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "shap",
	})
}

new p5(sketch)
