import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
	triangulate,
} from "../../helpers/index.ts"
import { type Disc, packDiscs } from "../../helpers/packedTree.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// A stained glass window cut along a Voronoi diagram. The seeds are packed discs whose size
// follows a noise field, so the panes are small in some areas and large in others; a ring of
// seeds far outside the frame closes the edge panes. Each cell is the polygon of the
// circumcenters of its seed's Delaunay triangles. A slow noise field gives neighbouring panes
// related colors; each pane is filled with a radial gradient, light at the middle and dark at
// the rim, and streaked with faint lines. Thick dark leading with round joins and a thin
// highlight join the panes, and light falls on the window from one side.

type Cell = { x: number; y: number; poly: Array<[number, number]> }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const css = (c: Rgb, a = 1): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
	const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]
	const WHITE: Rgb = [255, 255, 255]
	const BLACK: Rgb = [0, 0, 0]

	const buildCells = (points: Disc[], inner: number): Cell[] => {
		const triangles = triangulate(points)
		const centers: Array<[number, number]> = []
		const byPoint: number[][] = points.map(() => [])
		triangles.forEach((t, i) => {
			const a = points[t[0]]
			const b = points[t[1]]
			const c = points[t[2]]
			const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y))
			if (Math.abs(d) < 1e-9) {
				centers.push([(a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3])
			} else {
				const a2 = a.x * a.x + a.y * a.y
				const b2 = b.x * b.x + b.y * b.y
				const c2 = c.x * c.x + c.y * c.y
				centers.push([
					(a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
					(a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
				])
			}
			for (const k of t) byPoint[k].push(i)
		})
		const cells: Cell[] = []
		// Only the packed seeds: the ring outside the frame has open cells
		for (let i = 0; i < inner; i++) {
			const pt = points[i]
			const list = byPoint[i]
			if (list.length < 3) continue
			const poly = list
				.map((ti) => centers[ti])
				.sort(
					(u, v) =>
						Math.atan2(u[1] - pt.y, u[0] - pt.x) -
						Math.atan2(v[1] - pt.y, v[0] - pt.x),
				)
			cells.push({ x: pt.x, y: pt.y, poly })
		}
		return cells
	}

	const tracePoly = (poly: Array<[number, number]>): void => {
		context.moveTo(poly[0][0], poly[0][1])
		for (let k = 1; k < poly.length; k++) context.lineTo(poly[k][0], poly[k][1])
		context.closePath()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.height / 960
		const w = p.width
		const h = p.height
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const lead = mix(sorted[0], BLACK, 0.55)
		// Glass: every color but the darkest, unless the palette is tiny
		const glass = sorted.length > 2 ? sorted.slice(1) : sorted
		const order = [...glass].sort(() => p.random(-1, 1))

		// Seeds: packed discs, small where the size field is low
		const sx = p.random(1000)
		const sy = p.random(1000)
		const sizeDet = p.random(0.0012, 0.0026) / unit
		const minS = p.random(16, 26) * unit
		const maxS = p.random(80, 130) * unit
		const sizeAt = (x: number, y: number): number => {
			const n = simplexNoise(sx + x * sizeDet, sy + y * sizeDet) * 0.5 + 0.5
			return minS + (maxS - minS) * n ** 1.6
		}
		const margin = maxS
		const discs = packDiscs(40000, maxS, () => {
			const x = p.random(-margin, w + margin)
			const y = p.random(-margin, h + margin)
			return { x, y, s: sizeAt(x, y) }
		})
		const inner = discs.length
		const ringR = Math.hypot(w, h) * 1.2
		for (let k = 0; k < 32; k++) {
			const a = (k / 32) * Math.PI * 2
			discs.push({
				x: w / 2 + Math.cos(a) * ringR,
				y: h / 2 + Math.sin(a) * ringR,
				s: 0,
			})
		}
		const cells = buildCells(discs, inner)

		// Background behind the leading
		context.fillStyle = css(lead)
		context.fillRect(0, 0, w, h)

		const rx = p.random(1000)
		const ry = p.random(1000)
		const regionDet = p.random(0.0007, 0.0016) / unit
		const streakAngle = p.random(Math.PI)
		for (const cell of cells) {
			const n =
				simplexNoise(rx + cell.x * regionDet, ry + cell.y * regionDet) * 0.5 +
				0.5
			let index = Math.floor(n * order.length * 1.4) % order.length
			if (p.random(1) < 0.12) index = p.floor(p.random(order.length))
			const base = order[index]
			let radius = 0
			for (const [vx, vy] of cell.poly) {
				radius = Math.max(radius, Math.hypot(vx - cell.x, vy - cell.y))
			}
			radius = Math.min(radius, maxS * 2)
			const ox = cell.x + p.random(-0.25, 0.25) * radius
			const oy = cell.y + p.random(-0.25, 0.25) * radius
			const gradient = context.createRadialGradient(
				ox,
				oy,
				0,
				ox,
				oy,
				radius * 1.05,
			)
			const shift = p.random(-0.08, 0.08)
			gradient.addColorStop(0, css(mix(base, WHITE, 0.35 + shift)))
			gradient.addColorStop(0.55, css(mix(base, WHITE, 0.05 + shift * 0.5)))
			gradient.addColorStop(1, css(mix(base, BLACK, 0.4)))

			context.save()
			context.beginPath()
			tracePoly(cell.poly)
			context.fillStyle = gradient
			context.fill()
			context.clip()

			// Streaks in the glass, roughly parallel across the window
			const a = streakAngle + p.random(-0.35, 0.35)
			const ca = Math.cos(a)
			const sa = Math.sin(a)
			const streaks = p.floor(p.random(3, 9))
			context.lineCap = "round"
			for (let s = 0; s < streaks; s++) {
				const off = p.random(-1, 1) * radius
				const len = p.random(0.6, 1.6) * radius
				const mx = cell.x - sa * off + ca * p.random(-0.3, 0.3) * radius
				const my = cell.y + ca * off + sa * p.random(-0.3, 0.3) * radius
				const light = p.random(1) < 0.6
				context.strokeStyle = light
					? css(WHITE, p.random(0.05, 0.14))
					: css(BLACK, p.random(0.04, 0.1))
				context.lineWidth = p.random(0.6, 3) * unit
				context.beginPath()
				context.moveTo(mx - ca * len * 0.5, my - sa * len * 0.5)
				context.lineTo(mx + ca * len * 0.5, my + sa * len * 0.5)
				context.stroke()
			}
			// Small bubbles in the glass
			const bubbles = p.floor(p.random(0, 5))
			for (let b = 0; b < bubbles; b++) {
				context.fillStyle = css(WHITE, p.random(0.06, 0.18))
				context.beginPath()
				context.arc(
					cell.x + p.random(-0.6, 0.6) * radius,
					cell.y + p.random(-0.6, 0.6) * radius,
					p.random(0.6, 2) * unit,
					0,
					Math.PI * 2,
				)
				context.fill()
			}
			context.restore()
		}

		// Leading: thick dark strokes, then a thin highlight up and to the left
		const leadWidth = p.random(5, 8) * unit
		context.lineJoin = "round"
		context.lineCap = "round"
		context.beginPath()
		for (const cell of cells) tracePoly(cell.poly)
		context.strokeStyle = css(lead)
		context.lineWidth = leadWidth
		context.stroke()
		context.save()
		context.translate(-leadWidth * 0.18, -leadWidth * 0.18)
		context.strokeStyle = css(mix(lead, WHITE, 0.35), 0.55)
		context.lineWidth = Math.max(0.8, leadWidth * 0.18)
		context.stroke()
		context.restore()

		// Light through the window from one point
		const lx = p.random(0.1, 0.9) * w
		const ly = p.random(-0.2, 0.5) * h
		const glow = context.createRadialGradient(
			lx,
			ly,
			0,
			lx,
			ly,
			Math.hypot(w, h) * 0.7,
		)
		glow.addColorStop(0, "rgba(255,244,214,0.42)")
		glow.addColorStop(0.35, "rgba(255,236,200,0.14)")
		glow.addColorStop(1, "rgba(255,230,190,0)")
		context.globalCompositeOperation = "screen"
		context.fillStyle = glow
		context.fillRect(0, 0, w, h)
		// Darker corners
		const vignette = context.createRadialGradient(
			w / 2,
			h / 2,
			Math.min(w, h) * 0.35,
			w / 2,
			h / 2,
			Math.hypot(w, h) * 0.6,
		)
		vignette.addColorStop(0, "rgba(0,0,0,0)")
		vignette.addColorStop(1, "rgba(0,0,0,0.35)")
		context.globalCompositeOperation = "multiply"
		context.fillStyle = vignette
		context.fillRect(0, 0, w, h)
		context.globalCompositeOperation = "source-over"
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_stainedglass",
	})
}

new p5(sketch)
