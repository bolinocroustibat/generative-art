import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { drawQuads, QuadBatch } from "./stripRenderer.ts"

const STEPS = 1000

type Rgb = [number, number, number]
type Quad = { x: number; y: number; s: number; a: number }

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	const batch = new QuadBatch()

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for Processing's per-vertex fills (see framed/stripRenderer.ts)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = value % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	// A square with a random palette color on each corner
	const show = (q: Quad): void => {
		const ss = q.s * 0.5
		const cx = p.width / 2
		const cy = p.height / 2
		const c = Math.cos(q.a)
		const s = Math.sin(q.a)
		const corner = (dx: number, dy: number): [number, number] => [
			cx + q.x + c * dx - s * dy,
			cy + q.y + s * dx + c * dy,
		]
		const [ax, ay] = corner(-ss, -ss)
		const [bx, by] = corner(ss, -ss)
		const [qx, qy] = corner(ss, ss)
		const [dx, dy] = corner(-ss, ss)
		const n = rgbColors.length
		const ac = getColor(p.random(n))
		const bc = getColor(p.random(n))
		const qc = getColor(p.random(n))
		const dc = getColor(p.random(n))
		batch.quad(
			ax,
			ay,
			ac,
			255,
			bx,
			by,
			bc,
			255,
			qx,
			qy,
			qc,
			255,
			dx,
			dy,
			dc,
			255,
		)
	}

	// Squares split into four, or drawn and replaced by a smaller diamond turned 45°
	const generate = (): void => {
		p.randomSeed(seed)
		p.background(200)
		batch.clear()

		// The original square covered the 960 x 960 canvas; here it covers the long side
		const quads: Quad[] = [{ x: 0, y: 0, s: p.max(p.width, p.height), a: 0 }]
		for (let i = 0; i < STEPS; i++) {
			const ind = p.floor(p.random(quads.length * p.random(1)))
			const q = quads[ind]
			if (p.random(1) < 0.2) {
				quads.push({
					x: q.x,
					y: q.y,
					s: q.s * Math.SQRT2 * 0.5,
					a: q.a + p.HALF_PI / 2,
				})
				show(q)
			} else {
				const ms = q.s * 0.5
				for (let j = 0; j < 4; j++) {
					const ang = p.HALF_PI * (j + 0.5) + q.a
					const dx = p.cos(ang) * ms * 0.5 * Math.SQRT2
					const dy = p.sin(ang) * ms * 0.5 * Math.SQRT2
					quads.push({ x: q.x + dx, y: q.y + dy, s: ms, a: q.a })
				}
			}
			quads.splice(ind, 1)
		}
		for (const q of quads) show(q)
		drawQuads(p, batch, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "quaddiag2",
	})
}

new p5(sketch)
