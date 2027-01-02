import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of juice: the same grid of four-sided pyramids under the same floating blobs.
// The noise fields that place each pyramid's apex (its angle and its distance from the
// centre) are sampled along a small circle in noise space, so the apexes wander and the facets
// shift their light. The blobs and their dashed links stay put, drawn once on a layer of their
// own. At time 0 it is the still's picture; it loops.

type Rgb = [number, number, number]
type Point = [number, number]

type Blob = {
	xx: number
	yy: number
	ss: number
	r: number
	col: number
	form: Point[]
}

// One square of the grid: its corner, and the edge and tip colors of its four triangles
type Cell = { i: number; j: number; edges: string[]; tips: string[] }

// Radius of the circle in noise units: small, for a slow drift
const FLOW = 0.25

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let main: CanvasRenderingContext2D
	let ready = false
	let back = "#000"
	let cells: Cell[] = []
	let dd = 1
	let ddes = 0
	let ddet = 0
	let dang = 0
	let ades = 0
	let adet = 0
	let overlay: HTMLCanvasElement

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		main = p.drawingContext as CanvasRenderingContext2D
		ctx = main
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(4, 0.5)
		back = rgba(colors[rcol()], 255)

		const span = p.min(p.width, p.height)
		// Drawn in a 960 px wide space
		const unit = span / 960

		// Grid of squares, each split into four triangles meeting at a shifted center
		const dc = p.floor(p.random(10, 33))
		dd = p.width / dc
		const rows = p.ceil(p.height / dd)
		ddes = p.random(10000)
		ddet = p.random(0.01)
		dang = p.random(p.TAU)
		ades = p.random(10000)
		adet = p.random(0.01)
		cells = []
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < dc; i++) {
				const edges: string[] = []
				const tips: string[] = []
				for (let k = 0; k < 4; k++) {
					edges.push(rgba(darkened(colors[rcol()], p.random(0.3)), 255))
					tips.push(rgba(colors[rcol()], 255))
				}
				cells.push({ i, j, edges, tips })
			}
		}

		// Everything above the grid goes on a transparent layer, drawn once
		overlay = document.createElement("canvas")
		overlay.width = p.width
		overlay.height = p.height
		const layer = overlay.getContext("2d")
		if (!layer) return
		ctx = layer

		p.noiseDetail(1, 0.5)
		const blobs: Blob[] = []
		const des = p.random(10000)
		const det = p.random(0.01)
		const count = p.floor(p.random(500))
		for (let i = 0; i < count; i++) {
			const xx = p.random(p.width)
			const yy = p.random(p.height)
			const ss =
				span * p.random(0.2, 0.4) * p.noise(des + xx * det, des + yy * det)
			blobs.push(createBlob(xx, yy, ss))
		}

		// Small satellite blobs inserted right after their parent
		for (let i = 0; i < blobs.length; i++) {
			const cc = p.floor(p.random(6) * p.random(1))
			const b = blobs[i]
			for (let j = 0; j < cc; j++) {
				const ang = p.random(p.TAU)
				const ddd = p.random(b.r) * 1.2
				const nx = b.xx + p.cos(ang) * ddd
				const ny = b.yy + p.sin(ang) * ddd
				const ns = b.ss * p.random(0.4) * p.random(1)
				blobs.splice(i + 1, 0, createBlob(nx, ny, ns))
			}
			i += cc
		}

		// Dashed links between close blobs
		ctx.lineWidth = 1
		for (let i = 0; i < blobs.length; i++) {
			const b1 = blobs[i]
			for (let j = i + 1; j < blobs.length; j++) {
				const b2 = blobs[j]
				const dis = p.dist(b1.xx, b1.yy, b2.xx, b2.yy)
				if (dis < p.min(b1.ss, b2.ss) * 2) {
					const ang = p.atan2(b2.yy - b1.yy, b2.xx - b1.xx)
					const ca = Math.cos(ang)
					const sa = Math.sin(ang)
					let pos = 0
					while (pos < dis) {
						let npos = pos + p.random(3) * unit
						if (npos > dis) npos = dis
						const col = colors[rcol()]
						ctx.strokeStyle = rgba(col, 255)
						ctx.beginPath()
						ctx.moveTo(b1.xx + ca * pos, b1.yy + sa * pos)
						ctx.lineTo(b1.xx + ca * npos, b1.yy + sa * npos)
						ctx.stroke()
						pos = npos
					}
				}
			}
		}

		for (const blob of blobs) {
			showShadow(blob)
			show(blob)
		}
		ctx = main
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		const ox = FLOW * Math.sin(phase)
		const oz = FLOW * (1 - Math.cos(phase))
		p.noiseDetail(4, 0.5)
		ctx.fillStyle = back
		ctx.fillRect(0, 0, p.width, p.height)
		const strokes = new Path2D()
		for (const cell of cells) {
			const x = cell.i * dd
			const y = cell.j * dd
			const ang =
				dang +
				p.noise(ddes + cell.i * ddet + ox, ddes + cell.j * ddet, oz) * p.TAU
			const amp = p.noise(ades + cell.i * adet + ox, ades + cell.j * adet, oz)
			const c: Point = [
				x + dd * (0.5 + Math.cos(ang) * 0.4 * amp),
				y + dd * (0.5 + Math.sin(ang) * 0.4 * amp),
			]
			const corners: Point[] = [
				[x, y],
				[x + dd, y],
				[x + dd, y + dd],
				[x, y + dd],
			]
			for (let k = 0; k < 4; k++) {
				const a0 = corners[k]
				const a1 = corners[(k + 1) % 4]
				gradientShape(a0, a1, c, c, cell.edges[k], cell.tips[k], false)
				strokes.moveTo(a0[0], a0[1])
				strokes.lineTo(a1[0], a1[1])
				strokes.lineTo(c[0], c[1])
				strokes.closePath()
			}
		}
		ctx.lineWidth = 1
		ctx.strokeStyle = "rgba(0,0,0,0.0235)"
		ctx.stroke(strokes)
		ctx.drawImage(overlay, 0, 0)
	}

	const createBlob = (xx: number, yy: number, ss: number): Blob => {
		const r = ss * 0.5
		const col = rcol()
		const det = p.random(2)
		const des = p.random(100000)
		const res = p.floor(p.max(8, p.PI * r))
		const da = p.TAU / res
		const form: Point[] = []
		for (let i = 0; i < res; i++) {
			const ang = da * i
			let x = p.cos(ang)
			let y = p.sin(ang)
			const amp = 1 - p.noise(des + x * det, des + y * det) * 0.4
			x += p.cos(ang) * amp * r
			y += p.sin(ang) * amp * r
			form.push([x, y])
		}
		return { xx, yy, ss, r, col, form }
	}

	const show = (b: Blob): void => {
		const n = b.form.length
		const col = colors[b.col]
		const center: Point = [b.xx, b.yy]
		for (let i = 0; i < n; i++) {
			const p1 = b.form[i]
			const p2 = b.form[(i + 1) % n]
			gradientShape(
				[b.xx + p1[0], b.yy + p1[1]],
				[b.xx + p2[0], b.yy + p2[1]],
				center,
				center,
				rgba(col, 250),
				rgba(col, 0),
				false,
			)
		}

		let scol = rcol()
		for (let tries = 0; tries < 100 && sameColor(b.col, scol); tries++) {
			scol = rcol()
		}
		const second = colors[scol]
		for (let i = 0; i < n; i++) {
			const p1 = b.form[i]
			const p2 = b.form[(i + 1) % n]
			gradientShape(
				[b.xx + p1[0], b.yy + p1[1]],
				[b.xx + p2[0], b.yy + p2[1]],
				[b.xx + p2[0] * 0.6, b.yy + p2[1] * 0.6],
				[b.xx + p1[0] * 0.6, b.yy + p1[1] * 0.6],
				rgba(second, 40),
				rgba(second, 0),
				false,
			)
		}

		ctx.fillStyle = rgba(second, 255)
		ctx.beginPath()
		ctx.ellipse(b.xx, b.yy, b.r * 0.05, b.r * 0.05, 0, 0, Math.PI * 2)
		ctx.fill()
	}

	const showShadow = (b: Blob): void => {
		const n = b.form.length
		const des = b.r * 0.2
		for (let i = 0; i < n; i++) {
			const p1 = b.form[i]
			const p2 = b.form[(i + 1) % n]
			gradientShape(
				[b.xx + p2[0], b.yy + p2[1]],
				[b.xx + p1[0], b.yy + p1[1]],
				[b.xx + p1[0] * 2 + des, b.yy + p1[1] * 2 + des],
				[b.xx + p2[0] * 2 + des, b.yy + p2[1] * 2 + des],
				"rgba(0,0,0,0.0784)",
				"rgba(0,0,0,0)",
				false,
			)
		}
	}

	// Polygon a0 a1 b0 b1: colorA along the edge a0-a1, colorB at the b side
	const gradientShape = (
		a0: Point,
		a1: Point,
		b0: Point,
		b1: Point,
		colorA: string,
		colorB: string,
		stroke: boolean,
	): void => {
		const mx = (a0[0] + a1[0]) * 0.5
		const my = (a0[1] + a1[1]) * 0.5
		const bx = (b0[0] + b1[0]) * 0.5
		const by = (b0[1] + b1[1]) * 0.5
		let nx = -(a1[1] - a0[1])
		let ny = a1[0] - a0[0]
		const len = Math.hypot(nx, ny)
		let ex = bx
		let ey = by
		if (len > 0) {
			nx /= len
			ny /= len
			const d = (bx - mx) * nx + (by - my) * ny
			ex = mx + nx * d
			ey = my + ny * d
		}
		if (Math.hypot(ex - mx, ey - my) < 1e-6) {
			ctx.fillStyle = colorA
		} else {
			const gradient = ctx.createLinearGradient(mx, my, ex, ey)
			gradient.addColorStop(0, colorA)
			gradient.addColorStop(1, colorB)
			ctx.fillStyle = gradient
		}
		ctx.beginPath()
		ctx.moveTo(a0[0], a0[1])
		ctx.lineTo(a1[0], a1[1])
		ctx.lineTo(b0[0], b0[1])
		if (b1 !== b0) ctx.lineTo(b1[0], b1[1])
		ctx.closePath()
		ctx.fill()
		if (stroke) {
			ctx.strokeStyle = "rgba(0,0,0,0.0235)"
			ctx.stroke()
		}
	}

	const darkened = (col: Rgb, amount: number): Rgb => {
		return [col[0] * (1 - amount), col[1] * (1 - amount), col[2] * (1 - amount)]
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${Math.round(col[0])},${Math.round(col[1])},${Math.round(col[2])},${alpha / 255})`
	}

	const rcol = (): number => {
		return p.floor(p.random(colors.length))
	}

	const sameColor = (i: number, j: number): boolean => {
		const a = colors[i]
		const b = colors[j]
		return a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "juice/juice_motion",
	})
}

new p5(sketch)
