import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	loopSpin,
	packSprites,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of circles003: the same discs, fans of fading arcs and little squares. Every
// disc turns around its center with its arcs at its own pace: some make a whole turn per loop,
// one way or the other, some sway back and forth. The squares stay put. At time 0 it is the
// still's picture; it loops.

type Rgba = [number, number, number, number]

const BLACK: Rgba = [0, 0, 0, 255]
// How far a swaying disc turns, in radians
const SWAY = 0.5

type Op = (ctx: CanvasRenderingContext2D) => void

// One disc or block of squares, drawn once into an atlas
type Sprite = {
	// The point it turns around, and its spin level for loopSpin (0: it stays put)
	px: number
	py: number
	turns: boolean
	level: number
	ops: Op[]
	// Its box on the canvas (ox, oy, w, h) and in the atlas (page, sx, sy)
	ox: number
	oy: number
	w: number
	h: number
	page: number
	sx: number
	sy: number
}

// The discs are flat shapes drawn on a 2D canvas, their vertex-color fades made into radial
// gradients. The fill and stroke state carries over between shapes, so the current fill is
// tracked: after a fade, it is the fade's last, transparent color.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let currentFill: Rgba = [255, 255, 255, 255]
	let stroke: Rgba | null = BLACK
	let weight = 1
	let sprites: Sprite[] = []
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

	const sprite = (
		px: number,
		py: number,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		ops: Op[],
		turns = true,
	): Sprite => {
		const ox = Math.floor(x1 - weight - 2)
		const oy = Math.floor(y1 - weight - 2)
		return {
			px,
			py,
			turns,
			level: 0,
			ops,
			ox,
			oy,
			w: Math.ceil(x2 + weight + 2) - ox,
			h: Math.ceil(y2 + weight + 2) - oy,
			page: 0,
			sx: 0,
			sy: 0,
		}
	}

	// The still's random calls, in the same order, stored as sprites
	const build = (): void => {
		ready = false
		p.noiseSeed(seed)
		p.randomSeed(seed)
		sprites = []

		// Defaults: white fill, black 1 px stroke
		currentFill = [255, 255, 255, 255]
		stroke = BLACK

		// Drawn in a 960 x 960 space: sizes follow the short side, the count follows the area
		const span = p.min(p.width, p.height)
		const unit = span / 960
		const area = (p.width * p.height) / (span * span)
		weight = unit

		const cccc = p.round(p.floor(p.random(80, p.random(120, 200))) * area)
		for (let c = 0; c < cccc; c++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			let s = span * p.random(1) * p.random(1) * p.random(1)
			const ops: Op[] = []

			const rnd = p.floor(p.random(3))

			if (rnd === 0) {
				const s1 = p.random(s * 0.5, s)
				currentFill = rcol()
				ops.push(ellipse(x, y, s1))

				const s2 = p.random(s1)
				currentFill = rcol()
				ops.push(ellipse(x, y, s2))

				const cc = p.floor(p.random(1, 6))
				for (let j = 0; j < cc; j++) {
					const a1 = p.random(p.TWO_PI)
					const a2 = a1 + p.random(p.TWO_PI) * p.random(1)
					stroke = null
					if (p.random(1) < 0.5) ops.push(arc(x, y, s, a1, a2, rcol(), 255, 0))
					if (p.random(1) < 0.5) {
						const d1 = p.random(s)
						const d2 = p.random(2)
						ops.push(arc2(x, y, d1, d2, a1, a2, rcol(), 255, 0))
					}
				}

				const ccc = p.floor(p.random(2, p.random(2, 60)))
				const a1 = p.random(p.TWO_PI)
				const amp = p.random(p.TWO_PI)
				// Divided by cc here, not ccc
				const da = amp / cc
				const strokeColor = rcol()
				stroke = [strokeColor[0], strokeColor[1], strokeColor[2], 255]
				for (let i = 0; i < ccc; i++) {
					const ang = a1 + da * i
					ops.push(openArc(x, y, s, ang, ang + da * p.random(1)))
				}
				sprites.push(
					sprite(x, y, x - s / 2, y - s / 2, x + s / 2, y + s / 2, ops),
				)
			}
			if (rnd === 1) {
				const cw = p.floor(p.random(1, p.random(1, 6)))
				const ch = p.floor(p.random(1, p.random(1, 6)))
				s *= p.random(0.12) * p.random(0.5, 1)

				for (let j = 0; j < ch; j++) {
					for (let i = 0; i < cw; i++) {
						currentFill = rcol()
						ops.push(rect(x + i * s, y + j * s, s))
					}
				}
				sprites.push(sprite(x, y, x, y, x + cw * s, y + ch * s, ops, false))
			}

			if (rnd === 2) {
				const s1 = s * p.random(1)

				stroke = null
				ops.push(arc2(x, y, s1, s, 0, p.TWO_PI, BLACK, 30, 0))

				if (p.random(1) < 0.5) currentFill = rcol()
				ops.push(ellipse(x, y, s1))

				const cc = p.floor(p.random(2, p.random(2, 60)))
				const a1 = p.random(p.TWO_PI)
				const amp = p.random(p.TWO_PI)
				const da = amp / cc
				for (let i = 0; i < cc; i++) {
					const ang = a1 + da * i
					const end = ang + da * p.random(1)
					ops.push(arc2(x, y, s, s1, ang, end, rcol(), 220, 255))
				}
				sprites.push(
					sprite(x, y, x - s / 2, y - s / 2, x + s / 2, y + s / 2, ops),
				)
			}
		}
		// Motion only, after all of the still's random calls: squares stay put, discs turn
		for (const sp of sprites) {
			const level = p.random([-2, -1, 1, 2])
			if (sp.turns) sp.level = level
		}
		pages = packSprites(sprites)
		paint()
		ready = true
	}

	// Full circle, filled with the current fill, then stroked if there is a stroke
	const ellipse = (x: number, y: number, s: number): Op => {
		const fill = css(currentFill)
		const line = stroke ? css(stroke) : null
		return (ctx) => {
			ctx.beginPath()
			ctx.arc(x, y, s / 2, 0, Math.PI * 2)
			ctx.fillStyle = fill
			ctx.fill()
			if (line) {
				ctx.strokeStyle = line
				ctx.stroke()
			}
		}
	}

	const rect = (x: number, y: number, s: number): Op => {
		const fill = css(currentFill)
		const line = stroke ? css(stroke) : null
		return (ctx) => {
			ctx.beginPath()
			ctx.rect(x, y, s, s)
			ctx.fillStyle = fill
			ctx.fill()
			if (line) {
				ctx.strokeStyle = line
				ctx.stroke()
			}
		}
	}

	// The fill is a pie (when the current fill is not transparent), the stroke an open arc
	const openArc = (
		x: number,
		y: number,
		s: number,
		start: number,
		stop: number,
	): Op => {
		const fill = currentFill[3] > 0 ? css(currentFill) : null
		const line = stroke ? css(stroke) : null
		return (ctx) => {
			if (stop <= start) return
			if (fill) {
				ctx.beginPath()
				ctx.moveTo(x, y)
				ctx.arc(x, y, s / 2, start, stop)
				ctx.closePath()
				ctx.fillStyle = fill
				ctx.fill()
			}
			if (line) {
				ctx.beginPath()
				ctx.arc(x, y, s / 2, start, stop)
				ctx.strokeStyle = line
				ctx.stroke()
			}
		}
	}

	// Pie slice of diameter s, alpha fading from alp1 at the center to alp2 at the rim
	const arc = (
		x: number,
		y: number,
		s: number,
		a1: number,
		a2: number,
		col: Rgba,
		alp1: number,
		alp2: number,
	): Op => {
		const amp = (a2 - a1) % p.TWO_PI
		currentFill = withAlpha(col, alp2)
		return fade(x, y, 0, s * 0.5, a1, a1 + amp, col, alp1, alp2)
	}

	// Ring sector between diameters s1 and s2, alpha fading from alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgba,
		alp1: number,
		alp2: number,
	): Op => {
		currentFill = withAlpha(col, alp2)
		return fade(x, y, s1 * 0.5, s2 * 0.5, a1, a2, col, alp1, alp2)
	}

	const fade = (
		x: number,
		y: number,
		r1: number,
		r2: number,
		a1: number,
		a2: number,
		col: Rgba,
		alp1: number,
		alp2: number,
	): Op => {
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const c1 = css(withAlpha(col, r1 <= r2 ? alp1 : alp2))
		const c2 = css(withAlpha(col, r1 <= r2 ? alp2 : alp1))
		return (ctx) => {
			if (outer <= inner || a2 <= a1) return
			const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
			gradient.addColorStop(0, c1)
			gradient.addColorStop(1, c2)
			ctx.fillStyle = gradient
			ctx.beginPath()
			if (a2 - a1 >= p.TWO_PI) {
				ctx.arc(x, y, outer, 0, Math.PI * 2)
				if (inner > 0) {
					ctx.moveTo(x + inner, y)
					ctx.arc(x, y, inner, 0, Math.PI * 2, true)
				}
			} else {
				ctx.arc(x, y, outer, a1, a2)
				if (inner > 0) ctx.arc(x, y, inner, a2, a1, true)
				else ctx.lineTo(x, y)
				ctx.closePath()
			}
			ctx.fill()
		}
	}

	// Every sprite drawn once, unturned, in its own box of the atlas
	const paint = (): void => {
		for (const sp of sprites) {
			const ctx = pages[sp.page].getContext("2d")
			if (!ctx) continue
			ctx.save()
			ctx.beginPath()
			ctx.rect(sp.sx, sp.sy, sp.w, sp.h)
			ctx.clip()
			ctx.setTransform(1, 0, 0, 1, sp.sx - sp.ox, sp.sy - sp.oy)
			ctx.lineWidth = weight
			ctx.lineCap = "round"
			for (const op of sp.ops) op(ctx)
			ctx.restore()
		}
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "rgb(250,250,250)"
		ctx.fillRect(0, 0, p.width, p.height)
		for (const sp of sprites) {
			const a = loopSpin(phase, sp.level, SWAY)
			const c = Math.cos(a)
			const s = Math.sin(a)
			ctx.setTransform(c, s, -s, c, sp.px, sp.py)
			ctx.drawImage(
				pages[sp.page],
				sp.sx,
				sp.sy,
				sp.w,
				sp.h,
				sp.ox - sp.px,
				sp.oy - sp.py,
				sp.w,
				sp.h,
			)
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	const css = (col: Rgba): string =>
		`rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${p.constrain(col[3], 0, 255) / 255})`

	const withAlpha = (col: Rgba, alpha: number): Rgba => [
		col[0],
		col[1],
		col[2],
		alpha,
	]

	const rcol = (): Rgba => {
		const color = p.color(colors[p.floor(p.random(colors.length))])
		return [p.red(color), p.green(color), p.blue(color), 255]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "circles003/circles003_motion",
	})
}

new p5(sketch)
