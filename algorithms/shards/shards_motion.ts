import p5 from "p5"
import {
	type AtlasSprite,
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	packSprites,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"
import { voronoiCells } from "../../helpers/voronoi.ts"

// Moving version of shards: the same picture broken the same way. The pushed-apart shards drift
// back toward their places along the direction of their push, turning back as they go, nearly
// close the cracks, then spread out again, each a little ahead of or behind the others. In a
// kintsugi picture the light bands of the metal slide along the seams instead. At time 0 it is
// the still's picture; it loops.
//
// A picture shattered into shards. An offscreen picture is painted first: tilted or bent
// bands of the palette, a domain-warped noise ramp, warped concentric rings, or big shapes,
// some ruled with thin lines. It is then broken from one to four impact points, in one of
// three ways: a web of radial cracks crossed by partial rings around the main impact,
// Voronoi cells whose seeds crowd around the impacts and line up along rays, or straight
// cuts thrown one at a time into the piece under a point near an impact, along or across
// the direction to it. Drawn in a space 960 units high.

// How much of its push a shard gives back at the middle of the loop
const CLOSE = 0.8
// Room around a shard's polygon in its sprite for its shadow and bevel, in units
const SPRITE_MARGIN = 80

type Pt = [number, number]
type Picture = "bands" | "ramp" | "rings" | "shapes"
type Fracture = "web" | "voronoi" | "cuts"
type Ground = "dark" | "paper" | "ghost"

type Shard = {
	poly: Pt[]
	cx: number
	cy: number
	dx: number
	dy: number
	angle: number
	lift: number
}

// A shard painted once, as the still draws it, into an atlas page
type Sprite = AtlasSprite & {
	shard: Shard
	// Its box on the canvas, in pixels
	ox: number
	oy: number
	// Phase offset of its drift
	offset: number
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

const area = (poly: Pt[]): number => {
	let s = 0
	for (let i = 0; i < poly.length; i++) {
		const a = poly[i]
		const b = poly[(i + 1) % poly.length]
		s += a[0] * b[1] - b[0] * a[1]
	}
	return Math.abs(s) / 2
}

const centroid = (poly: Pt[]): Pt => {
	let x = 0
	let y = 0
	for (const v of poly) {
		x += v[0]
		y += v[1]
	}
	return [x / poly.length, y / poly.length]
}

// The two sides of a polygon cut by the line through (px, py) with normal (nx, ny)
const split = (
	poly: Pt[],
	px: number,
	py: number,
	nx: number,
	ny: number,
): [Pt[], Pt[]] => {
	const front: Pt[] = []
	const back: Pt[] = []
	for (let i = 0; i < poly.length; i++) {
		const a = poly[i]
		const b = poly[(i + 1) % poly.length]
		const da = (a[0] - px) * nx + (a[1] - py) * ny
		const db = (b[0] - px) * nx + (b[1] - py) * ny
		if (da >= 0) front.push(a)
		if (da <= 0) back.push(a)
		if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
			const t = da / (da - db)
			const q: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
			front.push(q)
			back.push(q)
		}
	}
	return [front, back]
}

const inside = (poly: Pt[], x: number, y: number): boolean => {
	let c = false
	for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
		const a = poly[i]
		const b = poly[j]
		if (
			a[1] > y !== b[1] > y &&
			x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]
		) {
			c = !c
		}
	}
	return c
}

const tracePath = (g: CanvasRenderingContext2D, poly: Pt[]): void => {
	g.moveTo(poly[0][0], poly[0][1])
	for (let k = 1; k < poly.length; k++) g.lineTo(poly[k][0], poly[k][1])
	g.closePath()
}

const matrixArgs = (
	m: DOMMatrix,
): [number, number, number, number, number, number] => [
	m.a,
	m.b,
	m.c,
	m.d,
	m.e,
	m.f,
]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	// The canvas the still's drawing goes to: a layer while building
	let context: CanvasRenderingContext2D
	let ready = false
	// Under the shards, and over them
	let base: HTMLCanvasElement | null = null
	let top: HTMLCanvasElement | null = null
	let sprites: Sprite[] = []
	let pages: HTMLCanvasElement[] = []
	// Kintsugi: the metal's shape, its sheen stops, and a canvas to color it in
	let metalMask: HTMLCanvasElement | null = null
	let metalLayer: HTMLCanvasElement | null = null
	let sheenStops: [number, string][] = []
	let sheenShift = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const layer = (): HTMLCanvasElement => {
		const canvas = document.createElement("canvas")
		canvas.width = p.width
		canvas.height = p.height
		return canvas
	}

	const use = (canvas: HTMLCanvasElement): void => {
		const g = canvas.getContext("2d")
		if (g) context = g
	}

	const pick = <T>(list: readonly T[]): T =>
		list[p.floor(p.random(list.length))]

	const shuffle = <T>(list: readonly T[]): T[] => {
		const out = [...list]
		for (let i = out.length - 1; i > 0; i--) {
			const j = p.floor(p.random(i + 1))
			const t = out[i]
			out[i] = out[j]
			out[j] = t
		}
		return out
	}

	// The picture to break, painted at the canvas's full pixel resolution
	const paintPicture = (
		kind: Picture,
		order: Rgb[],
		dark: Rgb,
		impacts: Pt[],
		unit: number,
	): HTMLCanvasElement => {
		const d = p.pixelDensity()
		const w = p.width
		const h = p.height
		const canvas = document.createElement("canvas")
		canvas.width = Math.round(w * d)
		canvas.height = Math.round(h * d)
		const g = canvas.getContext("2d")
		if (!g) return canvas
		const pw = canvas.width
		const ph = canvas.height
		const nx = p.random(1000)
		const ny = p.random(1000)

		if (kind === "shapes") {
			g.scale(d, d)
			const back = g.createLinearGradient(0, 0, w * p.random(0.3, 1), h)
			back.addColorStop(0, css(order[0]))
			back.addColorStop(1, css(mix(order[0], order[1], 0.35)))
			g.fillStyle = back
			g.fillRect(0, 0, w, h)
			const count = p.floor(p.random(5, 13))
			for (let k = 0; k < count; k++) {
				const c = order[1 + (k % (order.length - 1))]
				const x = p.random(-0.1, 1.1) * w
				const y = p.random(-0.1, 1.1) * h
				const s = p.random(200, 700) * unit * (1 - k / (count * 1.6))
				const gr = g.createLinearGradient(x - s, y - s, x + s, y + s)
				gr.addColorStop(0, css(mix(c, WHITE, 0.12)))
				gr.addColorStop(1, css(mix(c, BLACK, 0.12)))
				g.fillStyle = gr
				g.save()
				g.translate(x, y)
				g.rotate(p.random(Math.PI * 2))
				g.beginPath()
				const shape = p.random(1)
				if (shape < 0.35) {
					g.arc(0, 0, s * 0.5, 0, Math.PI * 2)
				} else if (shape < 0.55) {
					g.arc(0, 0, s * 0.6, 0, Math.PI)
				} else if (shape < 0.8) {
					g.rect(-s * 0.5, -s * p.random(0.08, 0.5), s, s * p.random(0.16, 1))
				} else {
					g.moveTo(-s * 0.6, s * 0.4)
					g.lineTo(s * 0.6, s * 0.4)
					g.lineTo(p.random(-0.4, 0.4) * s, -s * 0.6)
				}
				g.fill()
				// Thin rules across some shapes
				if (p.random(1) < 0.4) {
					g.clip()
					g.strokeStyle = css(mix(c, dark, 0.5), 0.5)
					g.lineWidth = p.random(1.5, 5) * unit
					const gap = p.random(10, 26) * unit
					for (let t = -s; t < s; t += gap) {
						g.beginPath()
						g.moveTo(t, -s)
						g.lineTo(t, s)
						g.stroke()
					}
				}
				g.restore()
			}
		} else {
			const image = g.createImageData(pw, ph)
			const data = image.data
			const scale = 1 / (unit * d)
			const angle = p.random(Math.PI * 2)
			const ca = Math.cos(angle)
			const sa = Math.sin(angle)
			const warpDet = p.random(0.0012, 0.004)
			const warp = p.random(1) < 0.3 ? 0 : p.random(20, 160)
			const exponent = p.random(0.6, 3)
			// Bands: widths repeating along the band direction
			const widths: number[] = []
			const bandColors: Rgb[] = []
			const bandCount = p.floor(p.random(5, 14))
			for (let k = 0; k < bandCount; k++) {
				widths.push(p.random(1) < 0.3 ? p.random(6, 18) : p.random(30, 140))
				bandColors.push(order[k % order.length])
			}
			const period = widths.reduce((s, v) => s + v, 0)
			const starts: number[] = []
			let acc = 0
			for (const v of widths) {
				starts.push(acc)
				acc += v
			}
			const ringCenter: Pt =
				p.random(1) < 0.5
					? impacts[0]
					: [p.random(-0.3, 1.3) * w, p.random(-0.3, 1.3) * h]
			const rcx = ringCenter[0] / unit
			const rcy = ringCenter[1] / unit
			const rampScale = p.random(0.0005, 0.0016)
			const rampSpan = p.random(1.2, 3.5)
			for (let py = 0; py < ph; py++) {
				const y = py * scale
				for (let px = 0; px < pw; px++) {
					const x = px * scale
					let r = 0
					let gg = 0
					let b = 0
					if (kind === "ramp") {
						const wx = simplexNoise(nx + x * rampScale, ny + y * rampScale)
						const wy = simplexNoise(
							nx + 31 + x * rampScale,
							ny + 17 + y * rampScale,
						)
						const v =
							simplexNoise(
								nx + 70 + x * rampScale * 0.7 + wx * 1.4,
								ny + 40 + y * rampScale * 0.7 + wy * 1.4,
							) *
								0.5 +
							0.5
						const c = gradientColor(order, v * rampSpan, exponent)
						r = c[0]
						gg = c[1]
						b = c[2]
					} else {
						const n =
							warp > 0
								? simplexNoise(nx + x * warpDet, ny + y * warpDet) * warp
								: 0
						const s =
							kind === "bands"
								? x * ca + y * sa + n + 2000
								: Math.hypot(x - rcx, y - rcy) + n * 0.6
						const m = ((s % period) + period) % period
						let k = bandCount - 1
						while (k > 0 && starts[k] > m) k--
						const t = (m - starts[k]) / widths[k]
						const c = bandColors[k]
						// Light at one edge of each band, shade at the other
						const shade = 1.08 - t * 0.16
						r = c[0] * shade
						gg = c[1] * shade
						b = c[2] * shade
					}
					const i = (py * pw + px) * 4
					data[i] = r
					data[i + 1] = gg
					data[i + 2] = b
					data[i + 3] = 255
				}
			}
			g.putImageData(image, 0, 0)
		}
		// Fine grain in the picture
		const image = g.getImageData(0, 0, pw, ph)
		const data = image.data
		let hash = p.floor(p.random(1 << 30))
		for (let i = 0; i < data.length; i += 4) {
			hash = (hash * 1103515245 + 12345) & 0x7fffffff
			const n = ((hash >> 8) / 8388608 - 0.5) * 14
			data[i] += n
			data[i + 1] += n
			data[i + 2] += n
		}
		g.putImageData(image, 0, 0)
		return canvas
	}

	const build = (): void => {
		ready = false
		sprites = []
		pages = []
		metalMask = null
		metalLayer = null
		base = layer()
		top = layer()
		use(base)
		p.randomSeed(seed)
		const unit = p.height / 960
		const w = p.width
		const h = p.height
		const d = p.pixelDensity()
		const diag = Math.hypot(w, h)
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const darkest = sorted[0]
		const lightest = sorted[sorted.length - 1]
		const dark = mix(darkest, BLACK, 0.5)
		const light = mix(lightest, WHITE, 0.4)

		// Choices of this picture
		const picture = pick<Picture>(["bands", "bands", "ramp", "rings", "shapes"])
		const fracture = pick<Fracture>(["web", "web", "voronoi", "cuts", "cuts"])
		const kintsugi = p.random(1) < 0.3
		const ground = pick<Ground>(["dark", "dark", "paper", "ghost"])
		const margin = p.random(1) < 0.45 ? p.random(40, 110) * unit : 0
		const impactCount =
			fracture === "web" ? pick([1, 1, 1, 2]) : pick([1, 1, 2, 2, 3, 4])
		const impacts: Pt[] = []
		for (let k = 0; k < impactCount; k++) {
			impacts.push([p.random(0.15, 0.85) * w, p.random(0.15, 0.85) * h])
		}
		const order = shuffle(sorted.length > 2 ? sorted : [...sorted, light])
		const pic = paintPicture(picture, order, dark, impacts, unit)

		// Fracture
		let polys: Pt[][] = []
		const nearestImpact = (x: number, y: number): Pt => {
			let best = impacts[0]
			let bd = Infinity
			for (const q of impacts) {
				const dd = Math.hypot(x - q[0], y - q[1])
				if (dd < bd) {
					bd = dd
					best = q
				}
			}
			return best
		}
		const reach = p.random(0.35, 0.8) * diag

		if (fracture === "web") {
			const [ix, iy] = impacts[0]
			const rays = p.floor(p.random(7, 19))
			const angles: number[] = []
			const a0 = p.random(Math.PI * 2)
			for (let i = 0; i < rays; i++) {
				angles.push(a0 + ((i + p.random(-0.35, 0.35)) / rays) * Math.PI * 2)
			}
			const radii: number[] = []
			let r = p.random(10, 30) * unit
			const ratio = p.random(1.3, 1.85)
			while (r < diag * 1.3) {
				radii.push(r)
				r *= ratio * p.random(0.85, 1.15)
			}
			radii.push(diag * 1.5)
			const vertex: Pt[][] = angles.map((a) =>
				radii.map((rr, j): Pt => {
					const last = j === radii.length - 1
					const jr = last ? 1 : 1 + p.random(-0.14, 0.14)
					const ja = a + (last ? 0 : p.random(-0.06, 0.06))
					return [ix + Math.cos(ja) * rr * jr, iy + Math.sin(ja) * rr * jr]
				}),
			)
			const ringChance = p.random(0.45, 0.95)
			for (let i = 0; i < rays; i++) {
				const left = vertex[i]
				const right = vertex[(i + 1) % rays]
				// Center triangle
				polys.push([[ix, iy], left[0], right[0]])
				let start = 0
				for (let j = 1; j < radii.length; j++) {
					if (j < radii.length - 1 && p.random(1) > ringChance) continue
					const poly: Pt[] = []
					for (let k = start; k <= j; k++) poly.push(right[k])
					for (let k = j; k >= start; k--) poly.push(left[k])
					polys.push(poly)
					start = j
				}
			}
			// Further impacts break the web with cuts around them
		} else if (fracture === "voronoi") {
			const points: Array<{ x: number; y: number }> = []
			const count = p.floor(p.random(120, 420))
			const aligned = p.random(1) < 0.6
			const rayAngles = impacts.map(() => {
				const n = p.floor(p.random(9, 22))
				const off = p.random(Math.PI * 2)
				return Array.from({ length: n }, (_, k) => off + (k / n) * Math.PI * 2)
			})
			const power = p.random(1.6, 3)
			for (let k = 0; k < count; k++) {
				if (p.random(1) < 0.12) {
					points.push({ x: p.random(w), y: p.random(h) })
					continue
				}
				const m = p.floor(p.random(impacts.length))
				const [ix, iy] = impacts[m]
				const r = reach * p.random(1) ** power + 4 * unit
				const a = aligned
					? pick(rayAngles[m]) + p.random(-0.05, 0.05)
					: p.random(Math.PI * 2)
				points.push({ x: ix + Math.cos(a) * r, y: iy + Math.sin(a) * r })
			}
			const innerCount = points.length
			const ringR = diag * 1.3
			for (let k = 0; k < 32; k++) {
				const a = (k / 32) * Math.PI * 2
				points.push({
					x: w / 2 + Math.cos(a) * ringR,
					y: h / 2 + Math.sin(a) * ringR,
				})
			}
			polys = voronoiCells(points, innerCount).map((c) => c.poly)
		} else {
			polys = [
				[
					[-10, -10],
					[w + 10, -10],
					[w + 10, h + 10],
					[-10, h + 10],
				],
			]
		}

		// Cuts thrown near the impacts: along the direction to the impact or across it
		const cutCount =
			fracture === "cuts"
				? p.floor(p.random(60, 260))
				: impactCount > 1 || p.random(1) < 0.5
					? p.floor(p.random(10, 60))
					: 0
		const radialBias = p.random(0.4, 0.85)
		const cutPower = p.random(1.4, 2.6)
		const minArea = (p.random(14, 30) * unit) ** 2
		for (let n = 0; n < cutCount; n++) {
			const [ix, iy] =
				fracture === "web" && impactCount > 1
					? impacts[1 + p.floor(p.random(impactCount - 1))]
					: pick(impacts)
			const r = reach * p.random(1) ** cutPower
			const a = p.random(Math.PI * 2)
			const qx = ix + Math.cos(a) * r
			const qy = iy + Math.sin(a) * r
			const index = polys.findIndex((poly) => inside(poly, qx, qy))
			if (index < 0) continue
			const dir =
				p.random(1) < radialBias
					? a + p.random(-0.12, 0.12)
					: a + Math.PI / 2 + p.random(-0.2, 0.2)
			const [f, b] = split(polys[index], qx, qy, -Math.sin(dir), Math.cos(dir))
			if (f.length < 3 || b.length < 3) continue
			if (area(f) < minArea || area(b) < minArea) continue
			polys.splice(index, 1, f, b)
		}

		// Random cuts through the largest pieces
		const extra = p.floor(p.random(0, 30))
		for (let n = 0; n < extra; n++) {
			let index = 0
			let best = 0
			for (let i = 0; i < polys.length; i++) {
				const s = area(polys[i]) * p.random(0.5, 1)
				if (s > best) {
					best = s
					index = i
				}
			}
			const [cx, cy] = centroid(polys[index])
			const dir = p.random(Math.PI)
			const [f, b] = split(polys[index], cx, cy, -Math.sin(dir), Math.cos(dir))
			if (f.length < 3 || b.length < 3) continue
			polys.splice(index, 1, f, b)
		}

		// Clip to the panel
		const x0 = margin
		const y0 = margin
		const x1 = w - margin
		const y1 = h - margin
		const clipped: Pt[][] = []
		for (const poly of polys) {
			let q = poly
			q = split(q, x0, 0, 1, 0)[0]
			if (q.length >= 3) q = split(q, x1, 0, -1, 0)[0]
			if (q.length >= 3) q = split(q, 0, y0, 0, 1)[0]
			if (q.length >= 3) q = split(q, 0, y1, 0, -1)[0]
			if (q.length >= 3 && area(q) > 1) clipped.push(q)
		}

		// Ground
		const groundColor = ground === "paper" ? light : dark
		context.fillStyle = css(groundColor)
		context.fillRect(0, 0, w, h)
		if (ground === "ghost" || (kintsugi && margin === 0)) {
			context.globalAlpha = 0.28
			context.drawImage(pic, 0, 0, w, h)
			context.globalAlpha = 1
		}
		const shadowColor = mix(dark, BLACK, 0.4)

		const tracePoly = (poly: Pt[]): void => tracePath(context, poly)

		if (kintsugi) {
			// The panel in place, then metal in the cracks
			if (margin > 0) {
				context.save()
				context.shadowColor = css(shadowColor, 0.55)
				context.shadowBlur = 30 * unit * d
				context.shadowOffsetX = 8 * unit * d
				context.shadowOffsetY = 12 * unit * d
				context.fillStyle = css(dark)
				context.fillRect(x0, y0, x1 - x0, y1 - y0)
				context.restore()
			}
			context.save()
			context.beginPath()
			context.rect(x0, y0, x1 - x0, y1 - y0)
			context.clip()
			context.drawImage(pic, 0, 0, w, h)

			// Metal: the warmest light color of the palette
			const warmth = (c: Rgb): number =>
				c[0] * 0.9 + c[1] * 0.5 - c[2] * 1.1 + luminance(c) * 0.6
			const metalBase = [...sorted].sort((a, b) => warmth(b) - warmth(a))[0]
			const metal = mix(metalBase, WHITE, 0.08)
			const bands = p.floor(p.random(4, 9))
			sheenStops = []
			for (let k = 0; k <= bands; k++) {
				const t = k / bands
				const c =
					k % 2 === 0
						? mix(metal, WHITE, p.random(0.25, 0.5))
						: mix(metal, BLACK, p.random(0.15, 0.35))
				sheenStops.push([t, css(c)])
			}
			// The sheen slides by one band along the diagonal at the middle of the loop
			sheenShift = 1 / bands
			const baseWidth = p.random(0.8, 2.6) * unit
			const nearWidth = p.random(4, 14) * unit
			const spread = reach * p.random(0.15, 0.45)
			const wobble = p.random(0.3, 0.9)
			const wx = p.random(1000)
			const wy = p.random(1000)
			// Each edge gets a width from its midpoint, so both pieces along it agree
			const edges: Array<[Pt, Pt, number]> = []
			for (const poly of clipped) {
				for (let k = 0; k < poly.length; k++) {
					const a = poly[k]
					const b = poly[(k + 1) % poly.length]
					const mx = (a[0] + b[0]) / 2
					const my = (a[1] + b[1]) / 2
					const [ix, iy] = nearestImpact(mx, my)
					const dd = Math.hypot(mx - ix, my - iy)
					const n = simplexNoise(
						wx + (mx * 0.006) / unit,
						wy + (my * 0.006) / unit,
					)
					const width =
						(baseWidth + nearWidth * Math.exp(-dd / spread)) * (1 + n * wobble)
					edges.push([a, b, Math.max(0.6 * unit, width)])
				}
			}
			// The seam's shadow goes under the metal, its highlight over it. The metal itself is
			// drawn in white into a mask that is colored with the moving sheen each frame.
			metalMask = layer()
			metalLayer = layer()
			const mask = metalMask.getContext("2d")
			const over = top.getContext("2d")
			if (!mask || !over) return
			for (const g of [mask, over]) {
				g.save()
				g.beginPath()
				g.rect(x0, y0, x1 - x0, y1 - y0)
				g.clip()
			}
			const targets = [context, mask, over]
			for (let pass = 0; pass < 3; pass++) {
				const g = targets[pass]
				g.lineJoin = "round"
				g.lineCap = "round"
				for (const [a, b, width] of edges) {
					g.beginPath()
					g.moveTo(a[0], a[1])
					g.lineTo(b[0], b[1])
					if (pass === 0) {
						g.strokeStyle = css(dark, 0.3)
						g.lineWidth = width + 2.5 * unit
					} else if (pass === 1) {
						g.strokeStyle = "#fff"
						g.lineWidth = width
					} else {
						g.strokeStyle = css(WHITE, 0.3)
						g.lineWidth = Math.max(0.5, width * 0.2)
					}
					g.stroke()
				}
			}
			// Splashes of metal where it struck
			for (const [ix, iy] of impacts) {
				const s = p.random(5, 14) * unit
				mask.fillStyle = "#fff"
				mask.beginPath()
				mask.arc(ix, iy, s, 0, Math.PI * 2)
				mask.fill()
				over.fillStyle = css(WHITE, 0.4)
				over.beginPath()
				over.arc(ix - s * 0.3, iy - s * 0.3, s * 0.35, 0, Math.PI * 2)
				over.fill()
			}
			mask.restore()
			over.restore()
			context.restore()
			use(top)
		} else {
			// Pieces pushed away from their impact
			const push = pick([p.random(4, 14), p.random(14, 40), p.random(40, 110)])
			const gap = p.random(1.5, 6) * unit
			const turn = p.random(0.02, p.random(1) < 0.3 ? 0.25 : 0.09)
			const liftChance = p.random(0.08, 0.45)
			const missingChance = p.random(1) < 0.5 ? p.random(0.01, 0.06) : 0
			const falloff = reach * p.random(0.2, 0.6)
			const shards: Shard[] = []
			for (const poly of clipped) {
				const [cx, cy] = centroid(poly)
				const [ix, iy] = nearestImpact(cx, cy)
				const dd = Math.hypot(cx - ix, cy - iy) + 1e-6
				const ux = (cx - ix) / dd
				const uy = (cy - iy) / dd
				const strength = Math.exp(-dd / falloff)
				const amount = gap + push * unit * strength * p.random(0.5, 1.2)
				if (p.random(1) < missingChance * (0.5 + strength * 2)) continue
				const lift =
					p.random(1) < liftChance * (0.4 + strength) ? p.random(0.3, 1) : 0
				shards.push({
					poly,
					cx,
					cy,
					dx: ux * amount,
					dy: uy * amount,
					angle: p.random(-1, 1) * turn * (0.3 + strength),
					lift,
				})
			}
			shards.sort((a, b) => a.lift - b.lift)
			const lx = -0.6
			const ly = -0.8
			// The still's transform of a shard: pushed, turned and grown about its centroid
			const place = (sh: Shard): DOMMatrix =>
				new DOMMatrix()
					.translate(sh.cx + sh.dx, sh.cy + sh.dy)
					.rotate((sh.angle * 180) / Math.PI)
					.scale(1 + sh.lift * 0.025)
					.translate(-sh.cx, -sh.cy)
			const room = SPRITE_MARGIN * unit
			for (const sh of shards) {
				const m = place(sh)
				let minX = Infinity
				let minY = Infinity
				let maxX = -Infinity
				let maxY = -Infinity
				for (const [x, y] of sh.poly) {
					const q = m.transformPoint({ x, y })
					minX = Math.min(minX, q.x)
					minY = Math.min(minY, q.y)
					maxX = Math.max(maxX, q.x)
					maxY = Math.max(maxY, q.y)
				}
				const ox = Math.floor(minX - room)
				const oy = Math.floor(minY - room)
				sprites.push({
					shard: sh,
					ox,
					oy,
					w: Math.ceil(maxX + room) - ox,
					h: Math.ceil(maxY + room) - oy,
					page: 0,
					sx: 0,
					sy: 0,
					offset: 0,
				})
			}
			pages = packSprites(sprites)
			for (const sprite of sprites) {
				const g = pages[sprite.page].getContext("2d")
				if (!g) continue
				const s = sprite.shard
				g.save()
				g.beginPath()
				g.rect(sprite.sx, sprite.sy, sprite.w, sprite.h)
				g.clip()
				g.translate(sprite.sx - sprite.ox, sprite.sy - sprite.oy)
				g.transform(...matrixArgs(place(s)))
				// Shadow
				g.save()
				g.shadowColor = css(shadowColor, 0.35 + s.lift * 0.3)
				g.shadowBlur = (3 + s.lift * 22) * unit * d
				g.shadowOffsetX = (1.5 + s.lift * 12) * unit * d
				g.shadowOffsetY = (2 + s.lift * 16) * unit * d
				g.beginPath()
				tracePath(g, s.poly)
				g.fillStyle = css(dark)
				g.fill()
				g.restore()
				// Face
				g.beginPath()
				tracePath(g, s.poly)
				g.clip()
				g.drawImage(pic, 0, 0, w, h)
				// Bevel: light on the edges facing the light, shade on the others
				const bevel = (1.2 + s.lift * 1.6) * unit
				g.lineJoin = "round"
				g.save()
				g.translate(lx * bevel, ly * bevel)
				g.beginPath()
				tracePath(g, s.poly)
				g.strokeStyle = css(mix(dark, BLACK, 0.3), 0.45)
				g.lineWidth = bevel * 2.2
				g.stroke()
				g.restore()
				g.save()
				g.translate(-lx * bevel, -ly * bevel)
				g.beginPath()
				tracePath(g, s.poly)
				g.strokeStyle = css(WHITE, 0.4 + s.lift * 0.25)
				g.lineWidth = bevel * 1.6
				g.stroke()
				g.restore()
				g.restore()
			}

			// Dust and grain go over the shards
			use(top)
			// Dust: small splinters near the impacts
			const dust = p.floor(p.random(40, 260))
			for (let k = 0; k < dust; k++) {
				const [ix, iy] = pick(impacts)
				const r = falloff * p.random(0.1, 1.6) * p.random(1)
				const a = p.random(Math.PI * 2)
				const x = ix + Math.cos(a) * r
				const y = iy + Math.sin(a) * r
				if (x < x0 - push || x > x1 + push || y < y0 - push || y > y1 + push)
					continue
				const s = p.random(1.5, 7) * unit
				const tri: Pt[] = [0, 1, 2].map((m): Pt => {
					const t = a + (m / 3) * Math.PI * 2 + p.random(-0.6, 0.6)
					const rr = s * p.random(0.4, 1.2)
					return [x + Math.cos(t) * rr, y + Math.sin(t) * rr]
				})
				context.save()
				context.shadowColor = css(shadowColor, 0.5)
				context.shadowBlur = 2 * unit * d
				context.shadowOffsetX = unit * d
				context.shadowOffsetY = 1.5 * unit * d
				context.beginPath()
				tracePoly(tri)
				context.fillStyle = css(dark)
				context.fill()
				context.restore()
				context.save()
				context.beginPath()
				tracePoly(tri)
				context.clip()
				// Each splinter shows a bit of the picture from nearer the impact
				const back = p.random(0.3, 0.9)
				context.drawImage(
					pic,
					(ix - x) * back * 0.3,
					(iy - y) * back * 0.3,
					w,
					h,
				)
				context.strokeStyle = css(WHITE, 0.35)
				context.lineWidth = 0.8 * unit
				context.stroke()
				context.restore()
			}
		}

		// Paper grain over everything
		const tile = document.createElement("canvas")
		tile.width = 256
		tile.height = 256
		const tg = tile.getContext("2d")
		if (tg) {
			const image = tg.createImageData(256, 256)
			for (let i = 0; i < image.data.length; i += 4) {
				const v = p.random(1) < 0.5 ? 0 : 255
				image.data[i] = v
				image.data[i + 1] = v
				image.data[i + 2] = v
				image.data[i + 3] = p.random(0, 18)
			}
			tg.putImageData(image, 0, 0)
			const pattern = context.createPattern(tile, "repeat")
			if (pattern) {
				context.save()
				context.scale(1 / d, 1 / d)
				context.fillStyle = pattern
				context.fillRect(0, 0, w * d, h * d)
				context.restore()
			}
		}
		// Darker corners
		const vignette = context.createRadialGradient(
			w / 2,
			h / 2,
			Math.min(w, h) * 0.4,
			w / 2,
			h / 2,
			diag * 0.62,
		)
		vignette.addColorStop(0, "rgba(0,0,0,0)")
		vignette.addColorStop(1, "rgba(0,0,0,0.25)")
		context.fillStyle = vignette
		context.fillRect(0, 0, w, h)

		// Motion only, after all of the still's random calls
		for (const sprite of sprites) sprite.offset = p.random(-0.6, 0.6)
		ready = true
	}

	p.draw = (): void => {
		if (!ready || !base || !top) return
		const phase = loopPhase(p)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(base, 0, 0)
		for (const sprite of sprites) {
			const s = sprite.shard
			// 1 at time 0, near 1 - CLOSE at the middle of the loop
			const f =
				1 -
				(CLOSE * (Math.cos(sprite.offset) - Math.cos(phase + sprite.offset))) /
					2
			// From the still's place to the place at f of its push and turn
			const a = (f - 1) * s.angle
			const c = Math.cos(a)
			const sn = Math.sin(a)
			const px = s.cx + s.dx
			const py = s.cy + s.dy
			const tx = s.cx + f * s.dx
			const ty = s.cy + f * s.dy
			ctx.setTransform(
				c,
				sn,
				-sn,
				c,
				tx - c * px + sn * py,
				ty - sn * px - c * py,
			)
			ctx.drawImage(
				pages[sprite.page],
				sprite.sx,
				sprite.sy,
				sprite.w,
				sprite.h,
				sprite.ox,
				sprite.oy,
				sprite.w,
				sprite.h,
			)
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		if (metalMask && metalLayer) {
			const g = metalLayer.getContext("2d")
			if (g) {
				const w = p.width
				const h = p.height
				// The sheen's axis runs from the top-left corner to the bottom-right one
				const shift = (sheenShift * (1 - Math.cos(phase))) / 2
				const sheen = g.createLinearGradient(
					shift * w,
					shift * h,
					(1 + shift) * w,
					(1 + shift) * h,
				)
				for (const [t, c] of sheenStops) sheen.addColorStop(t, c)
				g.globalCompositeOperation = "copy"
				g.drawImage(metalMask, 0, 0)
				g.globalCompositeOperation = "source-in"
				g.fillStyle = sheen
				g.fillRect(0, 0, w, h)
				g.globalCompositeOperation = "source-over"
				ctx.drawImage(metalLayer, 0, 0)
			}
		}
		ctx.drawImage(top, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "shards_motion",
	})
}

new p5(sketch)
