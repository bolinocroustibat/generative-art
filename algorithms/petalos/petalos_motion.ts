import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of petalos: the same 20 flowers. Every ring of petals, and the fan of thin
// spokes behind each flower, swings slowly back and forth around the flower's center, each on
// its own phase and in its own direction, like dials being turned; their grained shadows turn
// with them. At time 0 it is the still's picture; it loops.

// Largest swing of a ring, in radians either way, and of its outer edge, in pixels of a
// 960-pixel-high canvas: large rings turn by a smaller angle
const SWING = 0.3
const SWING_REACH = 70

type Sector = { a1: number; a2: number }

type Ring = {
	color: string
	ns: number
	ms: number
	as: number
	sectors: Sector[]
	// The fill of the disc over the ring, transparent or a color
	disc: string
	swing: number
	phase: number
}

type Flower = {
	x: number
	y: number
	pieFill: string
	pieStroke: string
	pieRadius: number
	pie: Sector[]
	rings: Ring[]
	swing: number
	phase: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let ready = false
	// The shadows are filled with a pattern of black pixels whose alpha is a per-pixel grain
	let grain: CanvasPattern | null = null
	let background = "#fff"
	let flowers: Flower[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		createGrain()
		seed = p.floor(p.random(999999))
		build()
	}

	const createGrain = (): void => {
		const w = ctx.canvas.width
		const h = ctx.canvas.height
		const canvas = document.createElement("canvas")
		canvas.width = w
		canvas.height = h
		const grainCtx = canvas.getContext("2d")
		if (!grainCtx) return
		const image = grainCtx.createImageData(w, h)
		const data = image.data
		for (let y = 0; y < h; y++) {
			// Counted from the bottom, at pixel centers
			const fy = (h - y - 0.5) * 0.001
			for (let x = 0; x < w; x++) {
				const fx = (x + 0.5) * 0.001
				const v = Math.sin(fx * 12.9898 + fy * 78.233) * 43758.5453
				const r = v - Math.floor(v)
				const i = (y * w + x) * 4
				data[i + 3] = Math.round((0.001 + r ** 0.4) * 255)
			}
		}
		grainCtx.putImageData(image, 0, 0)
		grain = ctx.createPattern(canvas, "repeat")
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const rgba = (c: p5.Color, alpha = 255): string =>
		`rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rgba(rcol())
		// The fill carried from one flower to the next, as the still keeps its last fill
		let currentFill = "rgba(255, 255, 255, 1)"
		flowers = []

		for (let f = 0; f < 20; f++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(0.5, 1.2) * p.random(0.2, 1)

			const ccc = p.floor(p.random(2, p.random(2, 60)))
			const a1 = p.random(p.TWO_PI)
			const amp = p.random(p.TWO_PI)
			const da = amp / ccc
			const pieStroke = rgba(rcol())
			const pie: Sector[] = []
			for (let k = 0; k < ccc; k++) {
				const ang = a1 + da * k
				pie.push({ a1: ang, a2: ang + da * p.random(1) })
			}
			const flower: Flower = {
				x,
				y,
				pieFill: currentFill,
				pieStroke,
				pieRadius: s * 0.6,
				pie,
				rings: [],
				swing: 0,
				phase: 0,
			}

			const sub = p.floor(p.random(1, p.random(6, 24)))
			let as = s
			for (let i = 0; i < sub; i++) {
				const ns = as * p.random(p.random(0.3, 0.7), 0.8)
				const color = rgba(rcol())
				const cc = p.floor(p.random(2, 20))
				const ia = p.random(p.TWO_PI)
				let ma = p.random(p.TWO_PI * 1.2)
				if (ma > p.TWO_PI) ma = p.TWO_PI
				const sda = p.random(p.TWO_PI / cc) * p.random(0.5, 1)
				const samp = p.random(0.02, 0.98)
				const ms = p.random(ns, p.random(as, s))
				const sectors: Sector[] = []
				for (let j = 0; j < cc; j++) {
					const ang = ia + sda * j
					sectors.push({ a1: ang, a2: ang + sda * samp })
				}
				currentFill = "rgba(0, 0, 0, 0)"
				if (p.random(1) < 0.7) currentFill = rgba(rcol())
				flower.rings.push({
					color,
					ns,
					ms,
					as,
					sectors,
					disc: currentFill,
					swing: 0,
					phase: 0,
				})
				as = ns
			}
			flowers.push(flower)
		}

		// Motion only, after all of the still's random calls
		const unit = p.height / 960
		const swingOf = (radius: number): number =>
			Math.min(SWING, (SWING_REACH * unit) / radius) *
			p.random(0.3, 1) *
			(p.random(1) < 0.5 ? -1 : 1)
		for (const flower of flowers) {
			flower.swing = swingOf(flower.pieRadius)
			flower.phase = p.random(p.TWO_PI)
			for (const ring of flower.rings) {
				ring.swing = swingOf(Math.max(ring.ms, ring.as) * 0.5)
				ring.phase = p.random(p.TWO_PI)
			}
		}
		ready = true
	}

	const ring = (
		target: CanvasRenderingContext2D,
		x: number,
		y: number,
		r1: number,
		r2: number,
		a1: number,
		a2: number,
	): void => {
		target.beginPath()
		target.arc(x, y, Math.max(r1, r2), a1, a2)
		target.arc(x, y, Math.min(r1, r2), a2, a1, true)
		target.closePath()
	}

	// Black ring sectors from r1 out to r2, turned by `turn`, whose alpha fades from alpha at r1
	// to 0 at r2, grained. The fade is drawn as one band per alpha step (at most 1/255 apart,
	// as fine as the canvas holds), each band filled with the grain pattern at the band's alpha:
	// no scratch canvas to mask and copy back, which stalls the page once per shadow.
	const shadow = (
		x: number,
		y: number,
		r1: number,
		r2: number,
		sectors: Sector[],
		turn: number,
		alpha: number,
	): void => {
		if (r1 === r2 || sectors.length === 0 || !grain) return
		const bands = Math.ceil(alpha)
		ctx.fillStyle = grain
		for (let k = 0; k < bands; k++) {
			const inner = r1 + ((r2 - r1) * k) / bands
			const outer = r1 + ((r2 - r1) * (k + 1)) / bands
			ctx.globalAlpha = (alpha / 255) * (1 - (k + 0.5) / bands)
			ctx.beginPath()
			for (const sector of sectors) {
				const a1 = sector.a1 + turn
				const a2 = sector.a2 + turn
				ctx.arc(x, y, Math.max(inner, outer), a1, a2)
				ctx.arc(x, y, Math.min(inner, outer), a2, a1, true)
				ctx.closePath()
			}
			ctx.fill()
		}
		ctx.globalAlpha = 1
	}

	const full: Sector[] = [{ a1: 0, a2: Math.PI * 2 }]

	p.draw = (): void => {
		if (!ready) return
		const loop = loopPhase(p)
		const swing = (amount: number, phase: number): number =>
			amount * (Math.sin(loop + phase) - Math.sin(phase))
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.lineWidth = Math.min(p.width, p.height) / 960
		for (const flower of flowers) {
			const { x, y } = flower
			// Thin spokes: pie slices in the carried fill, only their curve stroked
			const turn = swing(flower.swing, flower.phase)
			ctx.strokeStyle = flower.pieStroke
			for (const sector of flower.pie) {
				const a1 = sector.a1 + turn
				const a2 = sector.a2 + turn
				ctx.fillStyle = flower.pieFill
				ctx.beginPath()
				ctx.moveTo(x, y)
				ctx.arc(x, y, flower.pieRadius, a1, a2)
				ctx.closePath()
				ctx.fill()
				ctx.beginPath()
				ctx.arc(x, y, flower.pieRadius, a1, a2)
				ctx.stroke()
			}
			for (const r of flower.rings) {
				const t = swing(r.swing, r.phase)
				ctx.fillStyle = r.color
				for (const sector of r.sectors) {
					ring(ctx, x, y, r.ns * 0.5, r.ms * 0.5, sector.a1 + t, sector.a2 + t)
					ctx.fill()
				}
				shadow(x, y, r.ns * 0.5, r.ms * 0.5, r.sectors, t, 30)
				shadow(x, y, r.ns * 0.5, r.as * 0.5, full, 0, 10)
				ctx.fillStyle = r.disc
				ctx.beginPath()
				ctx.arc(x, y, r.ns * 0.5, 0, p.TWO_PI)
				ctx.fill()
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "petalos/petalos_motion",
	})
}

new p5(sketch)
