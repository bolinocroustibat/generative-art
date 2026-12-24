import type p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Kaiovodo (2015), shared by kaiovodo01 (index.ts) and kaiovodo00: a warped
// triangular lattice buried under millions of short noise-oriented strokes, white
// crosses spilling over the upper right half, and white blobs with an x in them.
// Drawn over several frames; the counts follow the canvas area.

export type KaiovodoConfig = {
	// Size of the Processing sketch
	baseWidth: number
	baseHeight: number
	// kaiovodo00 masks the edges with a white frame
	frame: boolean
	algorithmName: string
}

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40
// Short strokes are stroked in groups; they rarely overlap inside a group
const STROKE_GROUP = 64

export const kaiovodo =
	(config: KaiovodoConfig) =>
	(p: p5): void => {
		let seed: number
		let ctx: CanvasRenderingContext2D
		let unit = 1
		let w = config.baseWidth
		let h = config.baseHeight
		let phase = 0
		let cursor = 0
		let strokeCount = 0
		let crossCount = 0
		let blobCount = 0

		p.setup = async (): Promise<void> => {
			const dimensions = getCanvasDimensions(p)
			p.createCanvas(dimensions.width, dimensions.height, p.P2D)
			p.pixelDensity(2)
			ctx = p.drawingContext as CanvasRenderingContext2D
			seed = p.floor(p.random(999999))
			generate()
		}

		const generate = (): void => {
			p.randomSeed(seed)
			p.noiseSeed(seed)
			unit = p.min(p.width / config.baseWidth, p.height / config.baseHeight)
			w = p.width / unit
			h = p.height / unit
			const area = (w * h) / (config.baseWidth * config.baseHeight)
			strokeCount = p.round(2000000 * area)
			crossCount = p.round(60000 * area)
			blobCount = p.round(10000 * area)
			phase = 0
			cursor = 0
			p.push()
			p.scale(unit)
			p.background(255)
			lattice()
			p.pop()
			ctx.canvas.dataset.done = "false"
			p.loop()
		}

		const lattice = (): void => {
			const s = 60
			const lh = (Math.sqrt(3) * s) / 2
			const cw = p.floor(w / s) + 1
			const ch = p.floor(h / lh) + 1
			const def = 5
			const det = 0.05
			const px = (i: number, j: number): number =>
				i * s + s * 0.5 * (j % 2) + (p.noise(i * det, j * det) - 0.5) * s * def
			const py = (i: number, j: number): number =>
				j * lh + (p.noise(i * det, j * det) - 0.5) * lh * def
			for (let j = 0; j < ch; j++) {
				for (let i = 0; i < cw; i++) {
					const xx = px(i, j)
					const yy = py(i, j)
					p.noStroke()
					p.fill(0, 180)
					p.circle(xx, yy, 5)
					p.stroke(0, 40)
					const k = (j + 1) % 2 === 0 ? i + 1 : i - 1
					p.line(xx, yy, px(k, j + 1), py(k, j + 1))
					p.line(xx, yy, px(i, j + 1), py(i, j + 1))
					p.line(xx, yy, px(i + 1, j), py(i + 1, j))
				}
			}
		}

		const strokes = (deadline: number): void => {
			const det = 0.006
			ctx.strokeStyle = `rgba(0, 0, 0, ${40 / 255})`
			ctx.lineWidth = 1
			ctx.lineCap = "round"
			while (cursor < strokeCount && performance.now() < deadline) {
				ctx.beginPath()
				const end = Math.min(cursor + STROKE_GROUP, strokeCount)
				for (; cursor < end; cursor++) {
					const x = p.random(w)
					const y = p.random(h)
					const n = p.noise(x * det, y * det)
					const a = n * p.TWO_PI
					const d = n * 32
					ctx.moveTo(x, y)
					ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
				}
				ctx.stroke()
			}
		}

		const cross = (
			x: number,
			y: number,
			d: number,
			a: number,
			s: number,
		): void => {
			const r = d * 0.5
			const sep = r * s
			const r2 = Math.hypot(sep, sep)
			const da = p.TWO_PI / 4
			ctx.beginPath()
			for (let i = 0; i < 4; i++) {
				const ang = a + da * i
				const vx = x + Math.cos(ang - p.PI / 4) * r2
				const vy = y + Math.sin(ang - p.PI / 4) * r2
				if (i === 0) ctx.moveTo(vx, vy)
				else ctx.lineTo(vx, vy)
				const sx = Math.cos(ang - p.PI / 2) * sep
				const sy = Math.sin(ang - p.PI / 2) * sep
				const xx = x + Math.cos(ang) * r
				const yy = y + Math.sin(ang) * r
				ctx.lineTo(xx + sx, yy + sy)
				ctx.lineTo(xx - sx, yy - sy)
			}
			ctx.closePath()
			ctx.fill()
			ctx.stroke()
		}

		const crosses = (deadline: number): void => {
			const det = 0.005
			ctx.fillStyle = "#ffffff"
			ctx.strokeStyle = `rgba(0, 0, 0, ${200 / 255})`
			ctx.lineWidth = 1
			ctx.lineJoin = "miter"
			while (cursor < crossCount && performance.now() < deadline) {
				for (
					let end = Math.min(cursor + 100, crossCount);
					cursor < end;
					cursor++
				) {
					const x = p.random(w)
					const y = p.random(h)
					const n = p.noise(x * det, y * det)
					const dif = x - y + n * 110
					if (dif < 0) continue
					let tt = n * 40
					if (dif < 800) tt *= Math.sin(p.map(dif, 0, 800, 0.1, p.PI / 2))
					cross(x, y, tt, n * p.TWO_PI, p.random(0.12, 0.4))
				}
			}
		}

		// A wobbly closed curve of sec bezier arcs
		const blob = (x: number, y: number, d: number, sec: number): void => {
			const r = d * 0.5
			const da = p.TWO_PI / sec
			const kappa = 0.5522847498
			const k = (4 * kappa) / sec
			const points: [number, number][] = []
			for (let i = 0; i < sec; i++) {
				points.push([
					x + Math.cos(da * i) * r + r * p.random(-0.1, 0.1),
					y + Math.sin(da * i) * r + r * p.random(-0.1, 0.1),
				])
			}
			ctx.beginPath()
			ctx.moveTo(points[0][0], points[0][1])
			for (let i = 0; i < sec; i++) {
				const [x0, y0] = points[i]
				const [x1, y1] = points[(i + 1) % sec]
				ctx.bezierCurveTo(
					x0 + Math.cos(da * i + p.PI / 2) * r * k,
					y0 + Math.sin(da * i + p.PI / 2) * r * k,
					x1 + Math.cos(da * (i + 1) - p.PI / 2) * r * k,
					y1 + Math.sin(da * (i + 1) - p.PI / 2) * r * k,
					x1,
					y1,
				)
			}
			ctx.closePath()
			ctx.fill()
			ctx.stroke()
		}

		const blobs = (deadline: number): void => {
			const det = 0.005
			ctx.fillStyle = "#ffffff"
			ctx.strokeStyle = "#000000"
			ctx.lineWidth = 1
			while (cursor < blobCount && performance.now() < deadline) {
				for (
					let end = Math.min(cursor + 50, blobCount);
					cursor < end;
					cursor++
				) {
					const x = p.random(w)
					const y = p.random(h)
					const s = p.noise(x * det, y * det) * 80 - 40
					if (s <= 0) continue
					blob(x, y, s, 5)
					const ls = s * p.random(0.04, 0.16)
					ctx.beginPath()
					ctx.moveTo(x - ls, y - ls)
					ctx.lineTo(x + ls, y + ls)
					ctx.moveTo(x + ls, y - ls)
					ctx.lineTo(x - ls, y + ls)
					ctx.stroke()
				}
			}
		}

		const frame = (): void => {
			const bb = 80
			p.noStroke()
			p.fill(255)
			p.rect(0, bb * 1.5, bb * 1.5, h - bb * 3)
			p.rect(w - bb * 1.5, bb * 1.5, bb * 1.5, h - bb * 3)
			p.rect(0, 0, w, bb * 1.5)
			p.rect(0, h - bb * 1.5, w, bb * 1.5)
		}

		p.draw = (): void => {
			if (!ctx || phase > 2) return
			const deadline = performance.now() + FRAME_BUDGET
			p.push()
			p.scale(unit)
			if (phase === 0) {
				strokes(deadline)
				if (cursor >= strokeCount) {
					phase = 1
					cursor = 0
				}
			}
			if (phase === 1) {
				crosses(deadline)
				if (cursor >= crossCount) {
					phase = 2
					cursor = 0
				}
			}
			if (phase === 2) {
				blobs(deadline)
				if (cursor >= blobCount) {
					phase = 3
					if (config.frame) frame()
				}
			}
			p.pop()
			if (phase > 2) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
		}

		p.keyPressed = setupKeyboardControls(p, {
			generateFn: () => {
				seed = p.floor(p.random(999999))
				generate()
			},
			algorithmName: config.algorithmName,
		})
	}
