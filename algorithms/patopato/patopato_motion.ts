import p5 from "p5"
import {
	type AtlasSprite,
	curvePoint,
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	packSprites,
	setupKeyboardControls,
	triangulate,
} from "../../helpers/index.ts"

// Moving version of patopato: the same pile of translucent fans, rims and dotted cables. The fan
// and the segmented rim of every disc swing about its centre on their own, each with its own
// amplitude and phase, and everything stays in the still's order: later discs over earlier ones,
// each cable between its two discs. At time 0 it is the still's picture; it loops.

// Drawn in a 960 x 960 space
const BASE = 960

// Wire dots are grouped into small sprites no wider or taller than this, in units
const PIECE = 120

type Rgb = [number, number, number]
type Vec = { x: number; y: number }

type Sector = { a1: number; a2: number; col: Rgb; alp: number }
type Segment = { col: Rgb; glow: number }
type Dot = { x: number; y: number; s: number; col: Rgb; ring: Rgb | null }

// A sprite in the atlas, with the canvas point its anchor goes to (ax, ay in pixels) and the
// anchor's place in the sprite (hx, hy)
type Sprite = AtlasSprite & { ax: number; ay: number; hx: number; hy: number }

type Disc = {
	x: number
	y: number
	s: number
	sectors: Sector[]
	str: number
	strokeCol: Rgb
	fillCol: Rgb
	segments: Segment[]
	wire: Dot[][]
	fan: Sprite
	rim: Sprite
	pieces: Sprite[]
	fanAmp: number
	fanOffset: number
	rimAmp: number
	rimOffset: number
}

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ready = false
	let unit = 1
	let back: Rgb = [0, 0, 0]
	let discs: Disc[] = []
	let pages: HTMLCanvasElement[] = []
	let contexts: (CanvasRenderingContext2D | null)[] = []
	// The Delaunay mesh over the centers, drawn last
	let mesh: HTMLCanvasElement

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		mesh = document.createElement("canvas")
		seed = p.floor(p.random(999999))
		build()
	}

	const rgba = (c: Rgb, alpha: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${p.constrain(alpha, 0, 255) / 255})`

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	// Same as getInterpolatedColor
	const getColor = (v: number): Rgb => {
		const n = rgbColors.length
		const w = Math.abs(v) % n
		const c1 = rgbColors[Math.floor(w) % n]
		const c2 = rgbColors[Math.floor(w + 1) % n]
		const t = w % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const ellipse = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		s: number,
	): void => {
		ctx.beginPath()
		ctx.ellipse(x, y, Math.abs(s) / 2, Math.abs(s) / 2, 0, 0, Math.PI * 2)
	}

	// Ring segment whose alpha goes from shd1 at the inner radius to shd2 at the outer,
	// cut in small quads; with a stroke, every quad gets an outline
	const arc2 = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgb,
		shd1: number,
		shd2: number,
		stroke: string | null,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const amp = a2 - a1
		const ma = p.map(amp, 0, p.TAU, 0, 1)
		const cc = p.max(8, p.floor(p.max(r1, r2) * p.PI * ma))
		const da = amp / cc
		ctx.beginPath()
		for (let i = 0; i < cc; i++) {
			const ang = a1 + da * i
			ctx.moveTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1)
			ctx.lineTo(x + Math.cos(ang + da) * r1, y + Math.sin(ang + da) * r1)
			ctx.lineTo(x + Math.cos(ang + da) * r2, y + Math.sin(ang + da) * r2)
			ctx.lineTo(x + Math.cos(ang) * r2, y + Math.sin(ang) * r2)
			ctx.closePath()
		}
		if (Math.abs(r1 - r2) > 1e-6) {
			const gradient = ctx.createRadialGradient(
				x,
				y,
				Math.abs(r1),
				x,
				y,
				Math.abs(r2),
			)
			gradient.addColorStop(0, rgba(col, shd1))
			gradient.addColorStop(1, rgba(col, shd2))
			ctx.fillStyle = gradient
			ctx.fill()
		}
		if (stroke) {
			ctx.lineWidth = 1
			ctx.strokeStyle = stroke
			ctx.stroke()
		}
	}

	// Hanging cable between two centers, as a trail of tiny dots cut in small pieces
	const wire = (x1: number, y1: number, x2: number, y2: number): Dot[][] => {
		const dy = Math.abs(y1 - y2) + Math.abs(x1 - x2) * 0.2
		const cx = (x1 + x2) * 0.5
		const cy = (y1 + y2) * 0.5 + dy * 0.5
		// cy equals y1 when the cable hangs straight down from the lower center: step along the
		// whole cable instead, or t = 0 / 0 is NaN
		const steps =
			p.floor(p.dist(x1, y1, cx, cy) * 3) ||
			p.max(1, p.floor(p.dist(x1, y1, x2, y2) * 3))
		const halves: [number, number, number, number, number, number][] = [
			[x1, x1, cx, x2, 0.2, 0.5],
			[x1, cx, x2, x2, 0.5, 1],
		]
		const halvesY: [number, number, number, number][] = [
			[y1, y1, cy, y2],
			[y1, cy, y2, y2],
		]
		const pieces: Dot[][] = []
		let piece: Dot[] = []
		let box = [0, 0, 0, 0]
		for (let h = 0; h < 2; h++) {
			const [ax, bx, cxx, dx, s1, s2] = halves[h]
			const [ay, by, cyy, dyy] = halvesY[h]
			for (let i = 0; i <= steps; i++) {
				const t = i / steps
				const x = curvePoint(ax, bx, cxx, dx, t)
				const y = curvePoint(ay, by, cyy, dyy, t)
				let s = p.map(t, 0, 1, s1, s2)
				s = p.map(Math.cos(i * 0.2), 0, 1, 0.5 * s, 1.8 * s)
				const col = getColor(t * rgbColors.length)
				const ring = p.random(100) < 0.1 ? rcol() : null
				if (piece.length === 0) box = [x, y, x, y]
				box = [
					Math.min(box[0], x),
					Math.min(box[1], y),
					Math.max(box[2], x),
					Math.max(box[3], y),
				]
				piece.push({ x, y, s, col, ring })
				if (box[2] - box[0] > PIECE || box[3] - box[1] > PIECE) {
					pieces.push(piece)
					piece = []
				}
			}
		}
		if (piece.length > 0) pieces.push(piece)
		return pieces
	}

	// A sprite centred on (x, y) in units, reaching `radius` units around it
	const discSprite = (x: number, y: number, radius: number): Sprite => {
		const ax = x * unit
		const ay = y * unit
		const half = Math.ceil(radius * unit + 2)
		const w = half * 2 + 2
		return {
			w,
			h: w,
			page: 0,
			sx: 0,
			sy: 0,
			ax,
			ay,
			hx: half + (ax % 1),
			hy: half + (ay % 1),
		}
	}

	const pieceSprite = (dots: Dot[]): Sprite => {
		let x1 = Number.POSITIVE_INFINITY
		let y1 = Number.POSITIVE_INFINITY
		let x2 = Number.NEGATIVE_INFINITY
		let y2 = Number.NEGATIVE_INFINITY
		for (const d of dots) {
			const r = Math.abs(d.s) * (d.ring ? 10 : 0.5) + 1
			x1 = Math.min(x1, d.x - r)
			y1 = Math.min(y1, d.y - r)
			x2 = Math.max(x2, d.x + r)
			y2 = Math.max(y2, d.y + r)
		}
		const ox = Math.floor(x1 * unit) - 1
		const oy = Math.floor(y1 * unit) - 1
		const w = Math.ceil(x2 * unit) + 1 - ox
		const h = Math.ceil(y2 * unit) + 1 - oy
		// The anchor is the top-left corner, on a whole pixel
		return { w, h, page: 0, sx: 0, sy: 0, ax: ox, ay: oy, hx: 0, hy: 0 }
	}

	const build = (): void => {
		ready = false
		// The background is picked before seeding, as in the still
		back = rcol()

		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / BASE
		const W = p.width / unit
		const H = p.height / unit

		let ax = 0
		let ay = 0
		const points: Vec[] = []
		discs = []
		for (let i = 0; i < 100; i++) {
			let x = p.random(W)
			let y = p.random(H)
			points.push({ x, y })
			x -= x % 5
			y -= y % 5

			const s = p.random(BASE) * p.random(1)

			const sectors: Sector[] = []
			const ia = p.TAU
			let aa = ia
			let add = true
			while (add) {
				let na = aa + (p.PI * p.floor(p.random(8))) / 16
				if (na > ia + p.TAU) {
					add = false
					na = ia + p.TAU
				}
				const alp = p.random(255)
				sectors.push({ a1: aa, a2: na, col: rcol(), alp })
				aa = na
			}

			const str = s * p.random(0.1)
			const strokeCol = rcol()
			const fillCol = rcol()

			const segments: Segment[] = []
			const cc = p.floor(p.random(100) * p.random(1))
			for (let j = 0; j < cc; j++) {
				const col = rcol()
				const glow = p.random(200 * p.random(1))
				segments.push({ col, glow })
			}

			// Unused draw kept so the random sequence matches the still
			rcol()
			const pieces = wire(x, y, ax, ay)
			ax = x
			ay = y
			discs.push({
				x,
				y,
				s,
				sectors,
				str,
				strokeCol,
				fillCol,
				segments,
				wire: pieces,
				fan: discSprite(x, y, s / 2),
				rim: discSprite(x, y, (s + str) / 2),
				pieces: pieces.map(pieceSprite),
				fanAmp: 0,
				fanOffset: 0,
				rimAmp: 0,
				rimOffset: 0,
			})
		}

		mesh.width = p.width
		mesh.height = p.height
		const mctx = mesh.getContext("2d")
		if (!mctx) return
		mctx.setTransform(unit, 0, 0, unit, 0, 0)
		mctx.lineWidth = 1
		mctx.strokeStyle = "rgba(0,0,0,0.0157)"
		for (const [i1, i2, i3] of triangulate(points)) {
			const alpha = (p.random(30) + p.random(30) + p.random(30)) / 3
			mctx.beginPath()
			mctx.moveTo(points[i1].x, points[i1].y)
			mctx.lineTo(points[i2].x, points[i2].y)
			mctx.lineTo(points[i3].x, points[i3].y)
			mctx.closePath()
			mctx.fillStyle = rgba([255, 255, 255], alpha)
			mctx.fill()
			mctx.stroke()
		}

		// Motion only, after all of the still's random calls
		for (const d of discs) {
			d.fanAmp = p.random(0.15, 0.4) * (p.random(1) < 0.5 ? -1 : 1)
			d.fanOffset = p.random(p.TAU)
			d.rimAmp = p.random(0.15, 0.4) * (p.random(1) < 0.5 ? -1 : 1)
			d.rimOffset = p.random(p.TAU)
		}

		paintAtlas()
		ready = true
	}

	// Sets a context to draw in units inside a sprite, clipped to it
	const enter = (sprite: Sprite): CanvasRenderingContext2D | null => {
		const ctx = contexts[sprite.page]
		if (!ctx) return null
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.beginPath()
		ctx.rect(sprite.sx, sprite.sy, sprite.w, sprite.h)
		ctx.clip()
		ctx.setTransform(
			unit,
			0,
			0,
			unit,
			sprite.sx + sprite.hx - sprite.ax,
			sprite.sy + sprite.hy - sprite.ay,
		)
		return ctx
	}

	const paintAtlas = (): void => {
		const white: Rgb = [255, 255, 255]
		pages = packSprites(discs.flatMap((d) => [d.fan, d.rim, ...d.pieces]))
		// CPU-backed pages: thousands of small quads rasterize faster there, and drawing from them
		// stays fast in software rendering
		contexts = pages.map((page) => {
			const canvas = document.createElement("canvas")
			canvas.width = page.width
			canvas.height = page.height
			return canvas.getContext("2d", { willReadFrequently: true })
		})
		pages = contexts.map((c, i) => c?.canvas ?? pages[i])
		for (const d of discs) {
			const { x, y, s, str } = d
			let ctx = enter(d.fan)
			if (!ctx) return
			for (const sec of d.sectors) {
				arc2(
					ctx,
					x,
					y,
					s * 0.1,
					s,
					sec.a1,
					sec.a2,
					sec.col,
					sec.alp * 0.9,
					sec.alp,
					rgba(white, 18),
				)
			}
			ctx.restore()

			ctx = enter(d.rim)
			if (!ctx) return
			ctx.lineWidth = str
			ctx.strokeStyle = rgba(d.strokeCol, 255)
			ellipse(ctx, x, y, s)
			if (str > 0) ctx.stroke()
			ctx.fillStyle = rgba(d.fillCol, 255)
			ellipse(ctx, x, y, s * 0.1)
			ctx.fill()
			const da = p.TAU / d.segments.length
			d.segments.forEach((seg, j) => {
				if (!ctx) return
				arc2(
					ctx,
					x,
					y,
					s - str,
					s + str,
					da * j,
					da * (j + 1),
					seg.col,
					120,
					200,
					null,
				)
				arc2(
					ctx,
					x,
					y,
					s + str * 0.4,
					s + str,
					da * j,
					da * (j + 1),
					white,
					0,
					seg.glow,
					null,
				)
			})
			ctx.restore()

			d.wire.forEach((dots, k) => {
				const c = enter(d.pieces[k])
				if (!c) return
				for (const dot of dots) {
					c.fillStyle = rgba(dot.col, 255)
					ellipse(c, dot.x, dot.y, dot.s)
					c.fill()
					if (dot.ring) {
						c.strokeStyle = rgba(dot.ring, 255)
						c.lineWidth = 1
						ellipse(c, dot.x, dot.y, dot.s * 20)
						c.stroke()
					}
				}
				c.restore()
			})
		}
	}

	const blit = (
		ctx: CanvasRenderingContext2D,
		sprite: Sprite,
		angle: number,
	): void => {
		const c = Math.cos(angle)
		const s = Math.sin(angle)
		ctx.setTransform(c, s, -s, c, sprite.ax, sprite.ay)
		ctx.drawImage(
			pages[sprite.page],
			sprite.sx,
			sprite.sy,
			sprite.w,
			sprite.h,
			-sprite.hx,
			-sprite.hy,
			sprite.w,
			sprite.h,
		)
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = rgba(back, 255)
		ctx.fillRect(0, 0, p.width, p.height)
		for (const d of discs) {
			blit(
				ctx,
				d.fan,
				d.fanAmp * (Math.sin(phase + d.fanOffset) - Math.sin(d.fanOffset)),
			)
			blit(
				ctx,
				d.rim,
				d.rimAmp * (Math.sin(phase + d.rimOffset) - Math.sin(d.rimOffset)),
			)
			for (const piece of d.pieces) blit(ctx, piece, 0)
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(mesh, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "patopato_motion",
	})
}

new p5(sketch)
