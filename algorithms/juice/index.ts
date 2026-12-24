import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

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

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(4, 0.5)
		const back = colors[rcol()]
		p.background(back[0], back[1], back[2])

		const span = p.min(p.width, p.height)
		// Processing sketch was 960 px wide
		const unit = span / 960

		// Grid of squares, each split into four triangles meeting at a shifted center
		const dc = p.floor(p.random(10, 33))
		const dd = p.width / dc
		const rows = p.ceil(p.height / dd)
		const ddes = p.random(10000)
		const ddet = p.random(0.01)
		const dang = p.random(p.TAU)
		const ades = p.random(10000)
		const adet = p.random(0.01)
		ctx.lineWidth = 1
		ctx.strokeStyle = "rgba(0,0,0,0.0235)"
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < dc; i++) {
				const x = i * dd
				const y = j * dd
				const ang = dang + p.noise(ddes + i * ddet, ddes + j * ddet) * p.TAU
				const amp = p.noise(ades + i * adet, ades + j * adet)
				const c: Point = [
					x + dd * (0.5 + p.cos(ang) * 0.4 * amp),
					y + dd * (0.5 + p.sin(ang) * 0.4 * amp),
				]
				const corners: Point[] = [
					[x, y],
					[x + dd, y],
					[x + dd, y + dd],
					[x, y + dd],
				]
				for (let k = 0; k < 4; k++) {
					const edge = darkened(colors[rcol()], p.random(0.3))
					const tip = colors[rcol()]
					gradientShape(
						corners[k],
						corners[(k + 1) % 4],
						c,
						c,
						rgba(edge, 255),
						rgba(tip, 255),
						true,
					)
				}
			}
		}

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
		p.strokeWeight(1)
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

		p.noStroke()
		for (const blob of blobs) {
			showShadow(blob)
			show(blob)
		}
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

		p.fill(second[0], second[1], second[2])
		p.ellipse(b.xx, b.yy, b.r * 0.1, b.r * 0.1)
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
			generate()
		},
		algorithmName: "juice",
	})
}

new p5(sketch)
