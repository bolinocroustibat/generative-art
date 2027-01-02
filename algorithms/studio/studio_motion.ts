import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	packSprites,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of studio: the same packed circles, each a ring of arcs cut at random angles.
// Every ring makes one slow whole turn per loop around its center, half of them clockwise, half
// counterclockwise. At time 0 it is the still's picture; it loops.

// Drawn in a 960 x 960 space
const REF = 960

type Arc = { a1: number; a2: number; col: string }

type Ring = {
	// Center and diameter on the canvas, stroke width, arcs
	x: number
	y: number
	d: number
	weight: number
	arcs: Arc[]
	dir: number
	// The sprite: its box on the canvas (ox, oy, w, h) and in the atlas (page, sx, sy)
	ox: number
	oy: number
	w: number
	h: number
	page: number
	sx: number
	sy: number
}

type Circle = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let back = ""
	let rings: Ring[] = []
	let pages: HTMLCanvasElement[] = []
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

	// The palette color itself, picked by index
	const getColor = (v: number): string => {
		const n = colors.length
		return colors[p.floor(((v % n) + n) % n) % n]
	}

	const colorCircle = (a: number, seg: number): Arc[] => {
		const dd = [0, 1]
		for (let i = 0; i < seg; i++) dd.push(p.random(1))
		dd.sort((u, v) => u - v)
		let a1 = a
		const arcs: Arc[] = []
		for (let i = 1; i < seg + 2; i++) {
			const a2 = a + dd[i] * p.TWO_PI
			let col = getColor(p.random(colors.length))
			for (let k = 0; k < 100 && col === back; k++) {
				col = getColor(p.random(colors.length))
			}
			arcs.push({ a1, a2, col })
			a1 = a2
		}
		return arcs
	}

	// The still's random calls, in the same order, stored as rings
	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width, p.height) / REF
		const W = p.width / unit
		const H = p.height / unit

		back = getColor(p.random(colors.length))

		const cx = W / 2
		const cy = H / 2
		// Circles spread up to 1.5 half-widths from the center
		const spread = (p.max(W, H) / 2) * 1.5

		const points: Circle[] = []
		const cc = p.floor(p.random(100000 * p.random(1)))
		for (let i = 0; i < cc; i++) {
			const s = p.random(320)
			const d = p.random(spread - s)
			const a = p.random(p.TWO_PI)
			const x = cx + p.cos(a) * d
			const y = cy + p.sin(a) * d
			let add = true
			for (const pt of points) {
				const dx = x - pt.x
				const dy = y - pt.y
				const r = (s + pt.s) * 0.5
				if (dx * dx + dy * dy < r * r) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y, s })
		}

		const all: Ring[] = []
		for (const pt of points) {
			const seg = p.floor(p.random(3, 9))
			const ang = p.random(p.TWO_PI)
			getColor(p.random(colors.length))
			const ss = p.max(1, pt.s * p.random(0.01, 0.08))
			const arcs = colorCircle(ang, seg)
			const x = pt.x * unit
			const y = pt.y * unit
			const d = p.abs(pt.s - ss) * unit
			const weight = ss * unit
			const r = d / 2 + weight / 2 + 2
			const ox = Math.floor(x - r)
			const oy = Math.floor(y - r)
			const w = Math.ceil(x + r) - ox
			const h = Math.ceil(y + r) - oy
			all.push({
				x,
				y,
				d,
				weight,
				arcs,
				dir: 1,
				ox,
				oy,
				w,
				h,
				page: 0,
				sx: 0,
				sy: 0,
			})
		}
		// Motion only, after all of the still's random calls
		for (const ring of all) ring.dir = p.random(1) < 0.5 ? -1 : 1
		// A ring turns around its own center, so one off the canvas stays off it
		rings = all.filter(
			(r) =>
				r.ox + r.w > 0 && r.oy + r.h > 0 && r.ox < p.width && r.oy < p.height,
		)
		pages = packSprites(rings)
		paint()
		ready = true
	}

	// Every ring drawn once, unturned, in its own box of the atlas
	const paint = (): void => {
		for (const r of rings) {
			const ctx = pages[r.page].getContext("2d")
			if (!ctx) continue
			ctx.setTransform(1, 0, 0, 1, r.sx - r.ox, r.sy - r.oy)
			ctx.lineCap = "round"
			ctx.lineWidth = r.weight
			for (const a of r.arcs) {
				if (a.a2 <= a.a1) continue
				ctx.strokeStyle = a.col
				ctx.beginPath()
				ctx.arc(r.x, r.y, r.d / 2, a.a1, a.a2)
				ctx.stroke()
			}
		}
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = back
		ctx.fillRect(0, 0, p.width, p.height)
		for (const r of rings) {
			const a = phase * r.dir
			const c = Math.cos(a)
			const s = Math.sin(a)
			ctx.setTransform(c, s, -s, c, r.x, r.y)
			ctx.drawImage(
				pages[r.page],
				r.sx,
				r.sy,
				r.w,
				r.h,
				r.ox - r.x,
				r.oy - r.y,
				r.w,
				r.h,
			)
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "studio/studio_motion",
	})
}

new p5(sketch)
