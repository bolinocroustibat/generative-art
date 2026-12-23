import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960; the short side of the canvas is 960 units
const REF_SHORT = 960
// Stroke weights of the 10 000 scribbles are spread over a few batches
const WEIGHT_STEPS = 6

type Quad = { x: number; y: number; w: number; h: number }
type Rgb = [number, number, number]

// Squares packed on a grid, each with a spirograph of lines, inked by subtraction
const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for Processing's SUBTRACT blend mode
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		p.linePerspective(false)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const col = (i: number): Rgb => rgbColors[i % rgbColors.length]

	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = value % n
		const c1 = rgbColors[p.floor(v % n)]
		const c2 = rgbColors[p.floor((v + 1) % n)]
		const m = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * m,
			c1[1] + (c2[1] - c1[1]) * m,
			c1[2] + (c2[2] - c1[2]) * m,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width, p.height) / REF_SHORT
		const W = p.width / unit
		const H = p.height / unit

		p.push()
		p.blendMode(p.BLEND)
		p.background("#efcebf")
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)
		p.blendMode(p.SUBTRACT)

		const sub = p.floor(p.random(4, 14))
		const div = p.floor(2 ** p.floor(p.random(5)))
		const ss = W / sub
		const rows = p.ceil(H / ss)
		const sss = ss / div

		// Square tiles packed at random until the grid is full
		const spaces: boolean[][] = Array.from({ length: sub }, () =>
			new Array(rows).fill(false),
		)
		const quads: Quad[] = []
		let fress = sub * rows
		while (fress > 0) {
			p.random(1, sub * p.random(0.5, 1))
			const h = p.floor(p.random(1, p.min(sub, rows) * p.random(0.5, 1)))
			const w = h
			const x = p.floor(p.random(sub - w + 1))
			const y = p.floor(p.random(rows - h + 1))
			let free = true
			for (let yy = 0; yy < h && free; yy++) {
				for (let xx = 0; xx < w; xx++) {
					if (spaces[x + xx][y + yy]) {
						free = false
						break
					}
				}
			}
			if (free) {
				fress -= w * h
				for (let yy = 0; yy < h; yy++) {
					for (let xx = 0; xx < w; xx++) spaces[x + xx][y + yy] = true
				}
				quads.push({ x, y, w, h })
			}
		}

		const bb = 2
		const [lr, lg, lb] = col(1)
		for (const q of quads) {
			const [r, g, b] = getColor(p.random(rgbColors.length))
			p.fill(r, g, b, p.random(256))
			p.noStroke()
			p.rect(
				q.x * ss + bb,
				q.y * ss + bb,
				q.w * ss - bb * 2,
				q.h * ss - bb * 2,
				bb * 2,
			)

			p.stroke(lr, lg, lb, p.random(30, 60))
			p.strokeWeight(1)
			form(
				q.x * ss + q.w * ss * 0.5,
				q.y * ss + q.h * ss * 0.5,
				p.min(q.w, q.h) * 0.8 * ss,
			)
		}

		p.stroke(lr, lg, lb, p.random(40, 50))
		for (const thick of [false, true]) {
			p.strokeWeight(thick ? 1.2 : 0.8)
			p.beginShape(p.LINES)
			for (let i = 0; i <= p.max(sub, rows) * div; i++) {
				if ((i % div === 0) !== thick) continue
				const v = sss * i
				p.vertex(0, v)
				p.vertex(W, v)
				p.vertex(v, 0)
				p.vertex(v, H)
			}
			p.endShape()
		}

		// The original's leftover loop still draws one random alpha per cell
		for (let i = 0; i < sub * sub; i++) p.random(255)

		// Ten thousand short dark scribbles; arcs as polylines, grouped by stroke weight
		const batches: { verts: number[]; cols: number[] }[] = Array.from(
			{ length: WEIGHT_STEPS },
			() => ({ verts: [], cols: [] }),
		)
		const scribbles = p.floor((10000 * W * H) / (REF_SHORT * REF_SHORT))
		for (let i = 0; i < scribbles; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = p.random(12)
			const a1 = p.random(p.TWO_PI)
			const a2 = a1 + p.random(p.PI * 0.3)
			const gray = p.random(40)
			const alpha = p.random(255) * p.random(1) * p.random(1)
			const weight = p.random(1)
			const batch =
				batches[p.min(WEIGHT_STEPS - 1, p.floor(weight * WEIGHT_STEPS))]
			const steps = 6
			for (let k = 0; k < steps; k++) {
				const t1 = a1 + ((a2 - a1) * k) / steps
				const t2 = a1 + ((a2 - a1) * (k + 1)) / steps
				batch.verts.push(
					x + p.cos(t1) * s * 0.5,
					y + p.sin(t1) * s * 0.5,
					x + p.cos(t2) * s * 0.5,
					y + p.sin(t2) * s * 0.5,
				)
				batch.cols.push(gray, alpha, gray, alpha)
			}
		}
		batches.forEach((batch, b) => {
			p.strokeWeight((b + 0.5) / WEIGHT_STEPS)
			p.beginShape(p.LINES)
			for (let v = 0; v < batch.verts.length; v += 2) {
				p.stroke(batch.cols[v], batch.cols[v + 1])
				p.vertex(batch.verts[v], batch.verts[v + 1])
			}
			p.endShape()
		})

		p.blendMode(p.BLEND)
		p.pop()
	}

	// 1200 lines between two wobbling orbits, batched in one shape
	const form = (x: number, y: number, s: number): void => {
		const seg = 1200
		let r1 = s * p.random(0.3, 0.5)
		let r2 = s * p.random(0.5)
		const d1 = s * p.random(0.1)
		const d2 = s * p.random(0.1)
		r1 -= d1
		r2 -= d2
		const mr1 = 1 - p.random(0.4)
		const mr2 = 1 - p.random(0.4)
		const step = p.TWO_PI / seg
		const osc1 = step * p.floor(p.random(1, 14))
		const osc2 = step * p.floor(p.random(1, 14))
		const da1 = step * p.floor(p.random(6, p.random(40)))
		const da2 = step * p.floor(p.random(6, p.random(40)))
		const a1 = p.random(p.TWO_PI)
		const a2 = p.random(p.TWO_PI)
		const dd1 = step * p.floor(p.random(1, p.random(40)))
		const dd2 = step * p.floor(p.random(1, p.random(40)))

		p.beginShape(p.LINES)
		for (let i = 0; i < seg; i++) {
			const o1 = p.map(p.cos(osc1 * i), -1, 1, mr1, 1)
			const o2 = p.map(p.cos(osc2 * i), -1, 1, mr2, 1)
			p.vertex(
				x + p.cos(a1 + da1 * i) * r1 * o1 + p.cos(dd1 * i) * d1,
				y + p.sin(a1 + da1 * i) * r1 * o1 + p.sin(dd1 * i) * d1,
			)
			p.vertex(
				x + p.cos(a2 + da2 * i) * r2 * o2 + p.cos(dd2 * i) * d2,
				y + p.sin(a2 + da2 * i) * r2 * o2 + p.sin(dd2 * i) * d2,
			)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "radigrafff",
	})
}

new p5(sketch)
