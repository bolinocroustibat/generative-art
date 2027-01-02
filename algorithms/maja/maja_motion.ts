import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	packSprites,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of maja: the same grid and nested rings of arc segments. Each ring turns on its
// own: a ring of evenly spaced segments all around turns by one segment per loop, one way or the
// other, and a ring that covers only part of the circle sways back and forth. At time 0 it is the
// still's picture; it loops.

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
const SPACE = 960
// How far a partial ring sways, in radians
const SWAY = 0.5

type Level = {
	// Center and diameter in the 960 space
	x: number
	y: number
	as: number
	stroke: boolean
	disc: string | null
	arcFill: string | null
	arcs: [number, number][]
	// Turn per loop for a full ring (one segment), or sway for a partial one
	full: boolean
	step: number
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

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let levels: Level[] = []
	let pages: HTMLCanvasElement[] = []
	let background: HTMLCanvasElement
	let k = 1
	let tx = 0
	let ty = 0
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

	const rcol = (alpha = 255): string => {
		const c = p.color(getRandomColor(p, colors))
		return `rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`
	}

	const level = (
		x: number,
		y: number,
		as: number,
		stroke: boolean,
		disc: string | null,
		arcFill: string | null,
		arcs: [number, number][],
		full: boolean,
		step: number,
	): Level => {
		const cx = tx + x * k
		const cy = ty + y * k
		const r = (as / 2) * k + k + 2
		const ox = Math.floor(cx - r)
		const oy = Math.floor(cy - r)
		return {
			x,
			y,
			as,
			stroke,
			disc,
			arcFill,
			arcs,
			full,
			step,
			dir: 1,
			ox,
			oy,
			w: Math.ceil(cx + r) - ox,
			h: Math.ceil(cy + r) - oy,
			page: 0,
			sx: 0,
			sy: 0,
		}
	}

	// The still's random calls, in the same order, stored as rings
	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)
		k = p.min(p.width, p.height) / SPACE
		tx = (p.width - SPACE * k) / 2
		ty = (p.height - SPACE * k) / 2

		background = document.createElement("canvas")
		background.width = p.width
		background.height = p.height
		const bg = background.getContext("2d")
		if (!bg) return
		bg.fillStyle = "#EF002C"
		bg.fillRect(0, 0, p.width, p.height)
		bg.setTransform(k, 0, 0, k, tx, ty)
		const ccc = p.floor(p.random(12, 69))
		const sss = SPACE / ccc
		for (let j = 0; j < ccc; j++) {
			for (let i = 0; i < ccc; i++) {
				bg.fillStyle = `rgba(255,255,255,${p.random(255) / 255})`
				bg.beginPath()
				bg.roundRect(i * sss + 1, j * sss + 1, sss - 2, sss - 2, 2)
				bg.fill()
			}
		}

		levels = []
		for (let i = 0; i < 80; i++) {
			const s = SPACE * p.random(0.2) * p.random(0.2, 1) * p.random(1) * 3
			const x = p.random(s, SPACE - s)
			const y = p.random(s, SPACE - s)
			let ss = s
			let as = s
			let stroke = false
			while (ss > s * 0.1) {
				as = ss
				ss *= p.random(0.4, 0.9)
				const rnd = p.floor(p.random(3))
				stroke = !(p.random(1) < 0.5)
				const disc = rnd === 0 ? rcol() : null
				// Every branch but 1 also draws the wide-gap arcs
				const thin = rnd === 1
				const arcFill = rcol(p.random(250))
				const sub = p.floor(p.random(3, 17))
				const ang = p.random(p.TWO_PI)
				const bb = thin ? p.random(0.06) : p.random(0.35, 0.46)
				let amp = p.TWO_PI
				if (p.random(1) < 0.5) amp = p.random(p.TWO_PI)
				const da = amp / sub
				const arcs: [number, number][] = []
				for (let j = 0; j < sub; j++) {
					arcs.push([ang + (j + bb) * da, ang + (j + 1 - bb) * da])
				}
				levels.push(
					level(x, y, as, stroke, disc, arcFill, arcs, amp === p.TWO_PI, da),
				)
			}
			levels.push(level(x, y, s * 0.05, stroke, rcol(), null, [], true, 0))
		}
		// Motion only, after all of the still's random calls
		for (const l of levels) l.dir = p.random(1) < 0.5 ? -1 : 1
		pages = packSprites(levels)
		paint()
		ready = true
	}

	// Every ring drawn once, unturned, in its own box of the atlas
	const paint = (): void => {
		for (const l of levels) {
			const ctx = pages[l.page].getContext("2d")
			if (!ctx) continue
			ctx.setTransform(k, 0, 0, k, l.sx - l.ox + tx, l.sy - l.oy + ty)
			ctx.lineWidth = 1
			ctx.lineCap = "round"
			ctx.strokeStyle = "#000"
			const r = l.as / 2
			if (l.disc) {
				ctx.fillStyle = l.disc
				ctx.beginPath()
				ctx.arc(l.x, l.y, r, 0, p.TWO_PI)
				ctx.fill()
				if (l.stroke) ctx.stroke()
			}
			if (l.arcFill) {
				ctx.fillStyle = l.arcFill
				for (const [a1, a2] of l.arcs) {
					if (a2 <= a1) continue
					ctx.beginPath()
					ctx.moveTo(l.x, l.y)
					ctx.arc(l.x, l.y, r, a1, a2)
					ctx.closePath()
					ctx.fill()
					// A pie filled, but only its rim stroked
					if (l.stroke) {
						ctx.beginPath()
						ctx.arc(l.x, l.y, r, a1, a2)
						ctx.stroke()
					}
				}
			}
		}
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(background, 0, 0)
		for (const l of levels) {
			const a = l.full
				? (l.dir * l.step * phase) / p.TWO_PI
				: l.dir * SWAY * Math.sin(phase)
			const c = Math.cos(a)
			const s = Math.sin(a)
			const cx = tx + l.x * k
			const cy = ty + l.y * k
			ctx.setTransform(c, s, -s, c, cx, cy)
			ctx.drawImage(
				pages[l.page],
				l.sx,
				l.sy,
				l.w,
				l.h,
				l.ox - cx,
				l.oy - cy,
				l.w,
				l.h,
			)
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "maja/maja_motion",
	})
}

new p5(sketch)
