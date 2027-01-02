import p5 from "p5"
import {
	type AtlasSprite,
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	packSprites,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of caramel: the same packed discs and their long soft shadows. The light swings
// from side to side, so the shadows sweep around the discs, and each disc drifts on a small circle
// of its own, never far enough to touch a neighbour (the smallest stay put). At time 0 it is the
// still's picture; it loops.

// How far the light swings, in radians
const LIGHT_SWING = 0.5
// Radius of a disc's drift, as a share of its diameter: the packing keeps a gap of at least 10 %
// of two diameters between discs, more than two drifts of 4 %
const DRIFT = 0.04
// Discs smaller than this, in pixels, drift by under a pixel: they and their shadows stay fixed
const MOVING_FROM = 16

type Circle = { x: number; y: number; z: number }

type Disc = AtlasSprite & {
	x: number
	y: number
	z: number
	// Top-left corner of the sprite on the canvas at time 0, whole pixels
	ox: number
	oy: number
	// Phase of the drift
	phi: number
}

// Buckets of circles by the squares their reach overlaps, for overlap tests
class Grid {
	size: number
	buckets = new Map<number, Circle[]>()

	constructor(size: number) {
		this.size = size
	}

	key(i: number, j: number): number {
		return (i + 32768) * 65536 + (j + 32768)
	}

	add(c: Circle, reach: number): void {
		const i0 = Math.floor((c.x - reach) / this.size)
		const i1 = Math.floor((c.x + reach) / this.size)
		const j0 = Math.floor((c.y - reach) / this.size)
		const j1 = Math.floor((c.y + reach) / this.size)
		for (let i = i0; i <= i1; i++) {
			for (let j = j0; j <= j1; j++) {
				const k = this.key(i, j)
				const bucket = this.buckets.get(k)
				if (bucket) bucket.push(c)
				else this.buckets.set(k, [c])
			}
		}
	}

	// True when a circle of size s at (x, y) gets closer than (s + z) * factor to a stored one
	hits(x: number, y: number, s: number, factor: number): boolean {
		const reach = s * factor
		const i0 = Math.floor((x - reach) / this.size)
		const i1 = Math.floor((x + reach) / this.size)
		const j0 = Math.floor((y - reach) / this.size)
		const j1 = Math.floor((y + reach) / this.size)
		for (let i = i0; i <= i1; i++) {
			for (let j = j0; j <= j1; j++) {
				const bucket = this.buckets.get(this.key(i, j))
				if (!bucket) continue
				for (const c of bucket) {
					const limit = (s + c.z) * factor
					const dx = x - c.x
					const dy = y - c.y
					if (dx * dx + dy * dy < limit * limit) return true
				}
			}
		}
		return false
	}
}

// Shadow sprite extent, in disc diameters: from the center back to the rings' edge (0.7) and
// forward to the end of the long shadow (3)
const SHADOW_BACK = 0.7
const SHADOW_FRONT = 3

type Look = { fill: p5.Color; rings: p5.Color[] }

type ShadowLevel = { canvas: HTMLCanvasElement; unit: number; pad: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let background = "#000"
	let ang = 0
	let discs: Disc[] = []
	let pages: HTMLCanvasElement[] = []
	let shadows: ShadowLevel[] = []
	let base: HTMLCanvasElement
	let small: HTMLCanvasElement
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rgba = (col: p5.Color, alpha: number): string =>
		`rgba(${p.red(col)},${p.green(col)},${p.blue(col)},${alpha / 255})`

	// The still's random calls, in the same order, stored as discs
	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rgba(getRandomColor(p, colors), 255)

		// Drawn in a 960 x 960 space
		const span = p.min(p.width, p.height)
		ang = p.random(p.PI * 0.2, p.PI * 0.8)
		const points: Circle[] = []
		const grid = new Grid(span / 40)

		// Same number of tries per area as the 960 x 960 space
		const cc = p.floor(
			(p.random(p.random(200000)) * p.width * p.height) / (span * span),
		)
		for (let i = 0; i < cc; i++) {
			const xx = p.random(p.width)
			const yy = p.random(p.height)
			const ss = span * p.random(0.3)
			if (grid.hits(xx, yy, ss, 0.6)) continue
			const point = { x: xx, y: yy, z: ss }
			points.push(point)
			grid.add(point, ss * 0.6)
		}

		const black = p.color(0)
		shadows = []
		for (let unit = Math.ceil(span * 0.3); ; unit = Math.ceil(unit / 2)) {
			const pad = 2
			const canvas = document.createElement("canvas")
			canvas.width = Math.ceil(unit * (SHADOW_BACK + SHADOW_FRONT)) + pad * 2
			canvas.height = Math.ceil(unit * SHADOW_BACK * 2) + pad * 2
			const ctx = canvas.getContext("2d")
			if (!ctx) return
			// The black rings and the two cast shadows of a disc, pointing along +x
			const cx = pad + unit * SHADOW_BACK
			const cy = pad + unit * SHADOW_BACK
			ring(ctx, cx, cy, unit, unit * 1.06, black, 10)
			ring(ctx, cx, cy, unit, unit * 1.4, black, 20)
			fadeRect(ctx, cx, cy - unit * 0.5, unit * 0.9, unit, 20)
			fadeRect(ctx, cx, cy - unit * 0.5, unit * 3, unit, 10)
			shadows.push({ canvas, unit, pad })
			if (unit <= 8) break
		}

		// Small discs barely drift: they and their shadows are drawn once, on two fixed layers. The
		// shadows are all black, so their order does not change the picture.
		base = document.createElement("canvas")
		base.width = p.width
		base.height = p.height
		small = document.createElement("canvas")
		small.width = p.width
		small.height = p.height
		const baseCtx = base.getContext("2d")
		const smallCtx = small.getContext("2d")
		if (!baseCtx || !smallCtx) return
		baseCtx.fillStyle = background
		baseCtx.fillRect(0, 0, p.width, p.height)

		const looks: Look[] = []
		discs = []
		for (const pt of points) {
			const look = {
				fill: getRandomColor(p, colors),
				rings: [
					getRandomColor(p, colors),
					getRandomColor(p, colors),
					getRandomColor(p, colors),
				],
			}
			if (pt.z < MOVING_FROM) {
				if (pt.z > 0)
					shadow(baseCtx, pt.x, pt.y, pt.z, Math.cos(ang), Math.sin(ang))
				disc(smallCtx, pt.x, pt.y, pt.z, look)
				continue
			}
			looks.push(look)
			const reach = pt.z * 1.5 + 2
			const ox = Math.floor(pt.x - reach)
			const oy = Math.floor(pt.y - reach)
			discs.push({
				x: pt.x,
				y: pt.y,
				z: pt.z,
				ox,
				oy,
				phi: 0,
				w: Math.ceil(pt.x + reach) - ox,
				h: Math.ceil(pt.y + reach) - oy,
				page: 0,
				sx: 0,
				sy: 0,
			})
		}
		// Motion only, after all of the still's random calls
		for (const d of discs) d.phi = p.random(p.TAU)

		// Each moving disc with its colored rings, drawn once at its own sub-pixel offset
		pages = packSprites(discs)
		discs.forEach((d, i) => {
			const ctx = pages[d.page].getContext("2d")
			if (ctx) disc(ctx, d.sx + d.x - d.ox, d.sy + d.y - d.oy, d.z, looks[i])
		})
		ready = true
	}

	// A disc with its three colored rings
	const disc = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		z: number,
		look: Look,
	): void => {
		ctx.fillStyle = rgba(look.fill, 255)
		ctx.beginPath()
		ctx.arc(x, y, z * 0.5, 0, Math.PI * 2)
		ctx.fill()
		ring(ctx, x, y, z, z * 0.7, look.rings[0], 6)
		ring(ctx, x, y, z, z * 3, look.rings[1], 5)
		ring(ctx, x, y, z, z * 1.4, look.rings[2], 5)
	}

	// A disc's shadow sprite, from the smallest one at least its size, cast along (lc, ls)
	const shadow = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		z: number,
		lc: number,
		ls: number,
	): void => {
		let level = shadows[0]
		for (const l of shadows) if (l.unit >= z) level = l
		const k = z / level.unit
		ctx.setTransform(lc * k, ls * k, -ls * k, lc * k, x, y)
		const back = level.pad + level.unit * SHADOW_BACK
		ctx.drawImage(level.canvas, -back, -back)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	// Annulus whose alpha goes from alp1 at diameter s1 to 0 at diameter s2
	const ring = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		alp1: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : 0))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? 0 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, Math.PI * 2)
		if (inner > 0) ctx.arc(x, y, inner, 0, Math.PI * 2, true)
		ctx.fill()
	}

	// Black rectangle whose alpha fades from `alpha` on its left edge to 0 on its right edge
	const fadeRect = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		w: number,
		h: number,
		alpha: number,
	): void => {
		const gradient = ctx.createLinearGradient(x, 0, x + w, 0)
		gradient.addColorStop(0, `rgba(0,0,0,${alpha / 255})`)
		gradient.addColorStop(1, "rgba(0,0,0,0)")
		ctx.fillStyle = gradient
		ctx.fillRect(x, y, w, h)
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		const light = ang + LIGHT_SWING * Math.sin(phase)
		const lc = Math.cos(light)
		const ls = Math.sin(light)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(base, 0, 0)

		const offsets = discs.map((d) => {
			const r = d.z * DRIFT
			return [
				r * (Math.cos(phase + d.phi) - Math.cos(d.phi)),
				r * (Math.sin(phase + d.phi) - Math.sin(d.phi)),
			]
		})
		discs.forEach((d, i) => {
			shadow(ctx, d.x + offsets[i][0], d.y + offsets[i][1], d.z, lc, ls)
		})
		ctx.drawImage(small, 0, 0)
		discs.forEach((d, i) => {
			ctx.drawImage(
				pages[d.page],
				d.sx,
				d.sy,
				d.w,
				d.h,
				d.ox + offsets[i][0],
				d.oy + offsets[i][1],
				d.w,
				d.h,
			)
		})
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "caramel_motion",
	})
}

new p5(sketch)
