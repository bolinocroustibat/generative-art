import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { drawQuads, QuadBatch } from "./quadBatch.ts"

type Point = { x: number; y: number }
type Line = { x1: number; y1: number; x2: number; y2: number }
type Rgb = [number, number, number]

const BLACK: Rgb = [0, 0, 0]
const WHITE: Rgb = [255, 255, 255]

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	const batch = new QuadBatch()

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for Processing's per-vertex fills (see quadBatch.ts)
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

	// Two fans of lines cross into a warped grid; each cell gets a color and a soft fold
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)
		const W = p.width
		const H = p.height
		// The original was 960 x 960
		const unit = p.min(W, H) / 960

		const families: Line[][] = [[], []]
		for (let i = 0; i < 2; i++) {
			const x = W * p.random(-5, 5)
			const y = H * p.random(-5, 5)
			const d = W * 8
			const a = p.random(p.TWO_PI)

			const sub = p.floor(p.random(100, 800))
			const da = p.PI / sub
			const bb = -200 * unit
			for (let j = 0; j < sub; j++) {
				const dx = Math.cos(a + da * j) * d
				const dy = Math.sin(a + da * j) * d
				const x1 = x - dx
				const y1 = y - dy
				const x2 = x + dx
				const y2 = y + dy
				const inters: Point[] = []
				const edges: [number, number, number, number][] = [
					[bb, bb, W - bb, bb],
					[W - bb, bb, W - bb, H - bb],
					[W - bb, H - bb, bb, H - bb],
					[bb, H - bb, bb, bb],
				]
				for (const e of edges) {
					const inter = intersect(x1, y1, x2, y2, e[0], e[1], e[2], e[3])
					if (inter) inters.push(inter)
				}
				if (inters.length === 2) {
					families[i].push({
						x1: inters[0].x,
						y1: inters[0].y,
						x2: inters[1].x,
						y2: inters[1].y,
					})
				}
			}
		}
		const [lines1, lines2] = families

		batch.clear()
		for (let i = 0; i < lines1.length - 1; i++) {
			const h1 = lines1[i]
			const h2 = lines1[i + 1]
			for (let j = 0; j < lines2.length - 1; j++) {
				const v1 = lines2[j]
				const v2 = lines2[j + 1]
				const vert: Point[] = []
				for (const [a, b] of [
					[h1, v1],
					[h1, v2],
					[h2, v2],
					[h2, v1],
				] as const) {
					const inter = intersectLines(a, b)
					if (inter) vert.push(inter)
				}
				if (vert.length !== 4) continue
				const [q0, q1, q2, q3] = vert
				const col = rcol()
				batch.quad(
					q0.x,
					q0.y,
					col,
					255,
					q1.x,
					q1.y,
					col,
					255,
					q2.x,
					q2.y,
					col,
					255,
					q3.x,
					q3.y,
					col,
					255,
				)

				const w = p.random(0.2, 0.8)
				const h = p.random(0.2, 0.8)
				const cx = p.lerp(p.lerp(q0.x, q1.x, w), p.lerp(q3.x, q2.x, w), h)
				const cy = p.lerp(p.lerp(q0.y, q3.y, h), p.lerp(q1.y, q2.y, h), w)
				const c2x = p.lerp(q0.x, q3.x, h)
				const c2y = p.lerp(q0.y, q3.y, h)
				const c3x = p.lerp(q3.x, q2.x, w)
				const c3y = p.lerp(q3.y, q2.y, w)

				// Shadow toward the first edge, light toward the second
				batch.quad(
					cx,
					cy,
					BLACK,
					20,
					c2x,
					c2y,
					BLACK,
					20,
					q0.x,
					q0.y,
					BLACK,
					40,
					q1.x,
					q1.y,
					BLACK,
					40,
				)
				batch.quad(
					cx,
					cy,
					WHITE,
					20,
					c3x,
					c3y,
					WHITE,
					20,
					q2.x,
					q2.y,
					WHITE,
					10,
					q1.x,
					q1.y,
					WHITE,
					10,
				)
			}
		}
		drawQuads(p, batch, W, H)
	}

	const intersectLines = (l1: Line, l2: Line): Point | null =>
		intersect(l1.x1, l1.y1, l1.x2, l1.y2, l2.x1, l2.y1, l2.x2, l2.y2)

	// Segment intersection, as in the original
	const intersect = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		x3: number,
		y3: number,
		x4: number,
		y4: number,
	): Point | null => {
		const dx1 = x2 - x1
		const dy1 = y2 - y1
		const dx2 = x4 - x3
		const dy2 = y4 - y3
		const v1 = dx1 * y1 - dy1 * x1
		const v2 = dx2 * y3 - dy2 * x3
		if (
			dx1 * y3 - dy1 * x3 < v1 !== dx1 * y4 - dy1 * x4 < v1 &&
			dx2 * y1 - dy2 * x1 < v2 !== dx2 * y2 - dy2 * x2 < v2
		) {
			const det = 1 / (dx1 * dy2 - dy1 * dx2)
			return {
				x: -(dx1 * v2 - v1 * dx2) * det,
				y: -(dy1 * v2 - v1 * dy2) * det,
			}
		}
		return null
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "grids2017",
	})
}

new p5(sketch)
