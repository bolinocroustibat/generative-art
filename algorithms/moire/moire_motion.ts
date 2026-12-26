import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Moving version of moire: the same printed screens on the same paper, each sheet sliding
// around a small circle of its own, a few times its spacing wide, so the broad fringes where
// they cross sweep and swell. Every circle starts where the still's sheet lies, so at time 0
// it is the still's picture; it loops seamlessly. The fine grain stays on the paper.

type Screen = {
	kind: "rings" | "lines" | "rays"
	ink: Rgb
	spacing: number
	cx: number
	cy: number
	angle: number
	wobble: number
	det: number
	ox: number
	oy: number
}

// A screen printed once on its own sheet, larger than the canvas by `margin` on each side,
// and the circle it slides around
type Sheet = {
	canvas: HTMLCanvasElement
	radius: number
	phase: number
	turn: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let paper = "#ffffff"
	let sheets: Sheet[] = []
	let margin = 0
	// The grain, split into what it adds and what it removes
	let grainUp: HTMLCanvasElement | null = null
	let grainDown: HTMLCanvasElement | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

	// Offset of the wobble at a point, in canvas pixels
	const warp = (s: Screen, x: number, y: number): number =>
		s.wobble * simplexNoise(s.ox + x * s.det, s.oy + y * s.det)

	// The screens reach `margin` past the canvas, keeping the still's rings, lines and rays
	const drawRings = (ctx: CanvasRenderingContext2D, s: Screen): void => {
		const far =
			Math.max(
				Math.hypot(s.cx + margin, s.cy + margin),
				Math.hypot(p.width + margin - s.cx, s.cy + margin),
				Math.hypot(s.cx + margin, p.height + margin - s.cy),
				Math.hypot(p.width + margin - s.cx, p.height + margin - s.cy),
			) +
			s.wobble +
			s.spacing
		ctx.lineWidth = s.spacing * 0.5
		ctx.beginPath()
		for (let r = s.spacing; r < far; r += s.spacing) {
			const steps = Math.max(24, Math.ceil((p.TWO_PI * r) / 6))
			for (let i = 0; i <= steps; i++) {
				const a = (i / steps) * p.TWO_PI
				const ca = Math.cos(a)
				const sa = Math.sin(a)
				const rr = r + warp(s, s.cx + ca * r, s.cy + sa * r)
				const x = s.cx + ca * rr
				const y = s.cy + sa * rr
				if (i === 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
			}
		}
		ctx.stroke()
	}

	const drawLines = (ctx: CanvasRenderingContext2D, s: Screen): void => {
		const half = Math.hypot(p.width, p.height) / 2 + s.wobble + s.spacing
		const extra = margin * Math.SQRT2
		// Whole spacings and whole sample steps more, so the still's lines and samples stay
		const across = half + Math.ceil(extra / s.spacing) * s.spacing
		const along = half + Math.ceil(extra / 6) * 6
		const ux = Math.cos(s.angle)
		const uy = Math.sin(s.angle)
		const mx = p.width / 2
		const my = p.height / 2
		ctx.lineWidth = s.spacing * 0.5
		ctx.beginPath()
		for (let o = -across; o < half + extra; o += s.spacing) {
			for (let t = -along, i = 0; t <= along; t += 6, i++) {
				const bx = mx + ux * t - uy * o
				const by = my + uy * t + ux * o
				const w = warp(s, bx, by)
				const x = bx - uy * w
				const y = by + ux * w
				if (i === 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
			}
		}
		ctx.stroke()
	}

	// Rays as filled wedges, half of each period inked, bent by the wobble along their length
	const drawRays = (ctx: CanvasRenderingContext2D, s: Screen): void => {
		const far =
			Math.hypot(
				Math.max(s.cx, p.width - s.cx),
				Math.max(s.cy, p.height - s.cy),
			) + s.wobble
		// As many rays as fit at the given spacing a third of the way out
		const count = Math.round((p.TWO_PI * far * 0.33) / s.spacing)
		const step = p.TWO_PI / count
		// The rays start where they are half the spacing apart: closer in they would blur
		const inner = (count * s.spacing * 0.5) / p.TWO_PI
		// Longer by whole sample steps, so the still's samples stay
		const reach = far + Math.ceil((margin * Math.SQRT2) / 8) * 8
		ctx.beginPath()
		for (let k = 0; k < count; k++) {
			const a0 = s.angle + k * step
			const a1 = a0 + step * 0.5
			const edge = (a: number, out: boolean): void => {
				for (let r = inner, i = 0; r <= reach; r += 8, i++) {
					const rr = out ? reach - (r - inner) : r
					const bend =
						warp(s, s.cx + Math.cos(a) * rr, s.cy + Math.sin(a) * rr) / rr
					const x = s.cx + Math.cos(a + bend) * rr
					const y = s.cy + Math.sin(a + bend) * rr
					if (i === 0 && !out) ctx.moveTo(x, y)
					else ctx.lineTo(x, y)
				}
			}
			edge(a0, false)
			edge(a1, true)
			ctx.closePath()
		}
		ctx.fill()
	}

	const build = (): void => {
		p.randomSeed(seed)
		const unit = p.height / 960
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const paperRgb = sorted[sorted.length - 1]
		paper = `rgb(${paperRgb[0]},${paperRgb[1]},${paperRgb[2]})`
		// Inks: the middle of the palette first, the darkest only when it is short
		// that clearly stand out from the paper
		const visible = (c: Rgb): boolean => luminance(c) < luminance(paperRgb) - 70
		const middle = p.shuffle(sorted.slice(1, -1).filter(visible))
		const inks: Rgb[] =
			middle.length >= 2 ? middle : [...middle, sorted[0]].filter(visible)
		if (inks.length === 0) inks.push([40, 40, 50])

		const layers = p.random([2, 2, 2, 3])
		// One family of screens most of the time, so their fringes are broad and regular
		const kinds: Screen["kind"][] = ["rings", "lines", "rays"]
		const main = p.random(kinds)
		const spacing = p.random(5, 9) * unit
		const ccx = p.width * p.random(0.3, 0.7)
		const ccy = p.height * p.random(0.3, 0.7)
		const baseAngle = p.random(p.TWO_PI)
		// Each screen turns and stretches a little more than the one below: small steps make
		// broad fringes
		const turnStep = p.random(0.025, 0.08) * p.random([-1, 1])
		const stretchStep = p.random(0.015, 0.05) * p.random([-1, 1])
		const screens: Screen[] = []
		for (let l = 0; l < layers; l++) {
			const kind = l === 0 || p.random(1) < 0.6 ? main : p.random(kinds)
			const scatter = kind === "lines" ? p.random(0, 60) : p.random(40, 180)
			const a = p.random(p.TWO_PI)
			screens.push({
				kind,
				ink: inks[l % inks.length],
				spacing: spacing * (1 + l * stretchStep),
				cx: ccx + Math.cos(a) * scatter * unit,
				cy: ccy + Math.sin(a) * scatter * unit,
				angle: baseAngle + l * turnStep,
				wobble: p.random(4, 22) * unit,
				det: p.random(0.0008, 0.0025) / unit,
				ox: p.random(1000),
				oy: p.random(1000),
			})
		}

		// The motion: each sheet's circle, drawn after the still's random values
		const orbits = screens.map((s) => ({
			radius: s.spacing * p.random(1.5, 3),
			phase: p.random(p.TWO_PI),
			turn: p.random([-1, 1]),
		}))
		margin = Math.ceil(Math.max(...orbits.map((o) => o.radius)) * 2) + 2

		const width = p.width + margin * 2
		const height = p.height + margin * 2
		sheets = screens.map((s, l) => {
			const canvas = document.createElement("canvas")
			canvas.width = width
			canvas.height = height
			const sctx = canvas.getContext("2d")
			if (sctx) {
				sctx.translate(margin, margin)
				const ink = `rgb(${s.ink[0]},${s.ink[1]},${s.ink[2]})`
				sctx.strokeStyle = ink
				sctx.fillStyle = ink
				sctx.lineJoin = "round"
				if (s.kind === "rings") drawRings(sctx, s)
				else if (s.kind === "lines") drawLines(sctx, s)
				else drawRays(sctx, s)
			}
			return { canvas, ...orbits[l] }
		})

		bakeGrain()
	}

	// The fine grain, one value per pixel in [-9, 9], baked once into a layer that adds and a
	// layer that removes
	const bakeGrain = (): void => {
		const w = context.canvas.width
		const h = context.canvas.height
		const up = new ImageData(w, h)
		const down = new ImageData(w, h)
		let state = seed + 1
		for (let i = 0; i < up.data.length; i += 4) {
			state = (Math.imul(state, 1664525) + 1013904223) | 0
			const n = Math.round(((state >>> 8) / 16777216 - 0.5) * 18)
			const target = n > 0 ? up.data : down.data
			const v = Math.abs(n)
			target[i] = v
			target[i + 1] = v
			target[i + 2] = v
			up.data[i + 3] = 255
			down.data[i + 3] = 255
		}
		const toCanvas = (image: ImageData): HTMLCanvasElement => {
			const canvas = document.createElement("canvas")
			canvas.width = w
			canvas.height = h
			canvas.getContext("2d")?.putImageData(image, 0, 0)
			return canvas
		}
		grainUp = toCanvas(up)
		grainDown = toCanvas(down)
	}

	p.draw = (): void => {
		if (!grainUp || !grainDown) return
		const loop = loopPhase(p)
		const w = context.canvas.width
		const h = context.canvas.height

		context.save()
		context.setTransform(1, 0, 0, 1, 0, 0)
		context.globalCompositeOperation = "source-over"
		context.globalAlpha = 1
		context.fillStyle = paper
		context.fillRect(0, 0, w, h)

		// Each sheet laid down in multiply at its place on its circle
		context.globalCompositeOperation = "multiply"
		context.globalAlpha = 0.9
		for (const s of sheets) {
			const a = s.phase + loop * s.turn
			const dx = (Math.cos(a) - Math.cos(s.phase)) * s.radius
			const dy = (Math.sin(a) - Math.sin(s.phase)) * s.radius
			context.drawImage(s.canvas, dx - margin, dy - margin)
		}

		// The grain: subtract by adding to the inverted picture, then add
		context.globalAlpha = 1
		context.globalCompositeOperation = "difference"
		context.fillStyle = "#ffffff"
		context.fillRect(0, 0, w, h)
		context.globalCompositeOperation = "lighter"
		context.drawImage(grainDown, 0, 0)
		context.globalCompositeOperation = "difference"
		context.fillRect(0, 0, w, h)
		context.globalCompositeOperation = "lighter"
		context.drawImage(grainUp, 0, 0)
		context.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "moire/moire_motion",
	})
}

new p5(sketch)
