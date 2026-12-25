import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Moiré between printed screens. Two to four screens are printed in multiply on a light
// paper, each one ink: concentric rings around a point, parallel lines at an angle, or rays
// from a point. Their spacings, centres and angles differ a little, so broad fringes appear
// where they cross, and a slow wobble bends every ring and line so the fringes bend too.
// A fine grain covers the print.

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

	// Offset of the wobble at a point, in canvas pixels
	const warp = (s: Screen, x: number, y: number): number =>
		s.wobble * simplexNoise(s.ox + x * s.det, s.oy + y * s.det)

	const drawRings = (ctx: CanvasRenderingContext2D, s: Screen): void => {
		const far =
			Math.max(
				Math.hypot(s.cx, s.cy),
				Math.hypot(p.width - s.cx, s.cy),
				Math.hypot(s.cx, p.height - s.cy),
				Math.hypot(p.width - s.cx, p.height - s.cy),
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
		const ux = Math.cos(s.angle)
		const uy = Math.sin(s.angle)
		const mx = p.width / 2
		const my = p.height / 2
		ctx.lineWidth = s.spacing * 0.5
		ctx.beginPath()
		for (let o = -half; o < half; o += s.spacing) {
			for (let t = -half, i = 0; t <= half; t += 6, i++) {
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
		ctx.beginPath()
		for (let k = 0; k < count; k++) {
			const a0 = s.angle + k * step
			const a1 = a0 + step * 0.5
			const edge = (a: number, out: boolean): void => {
				for (let r = inner, i = 0; r <= far; r += 8, i++) {
					const rr = out ? far - (r - inner) : r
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

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.height / 960
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const paper = sorted[sorted.length - 1]
		// Inks: the middle of the palette first, the darkest only when it is short
		// that clearly stand out from the paper
		const visible = (c: Rgb): boolean => luminance(c) < luminance(paper) - 70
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

		context.save()
		context.setTransform(1, 0, 0, 1, 0, 0)
		context.globalCompositeOperation = "source-over"
		context.fillStyle = `rgb(${paper[0]},${paper[1]},${paper[2]})`
		context.fillRect(0, 0, context.canvas.width, context.canvas.height)
		context.restore()

		// Each screen is printed on its own sheet, then laid down in multiply, so its own
		// lines never darken where they touch
		const sheet = document.createElement("canvas")
		sheet.width = context.canvas.width
		sheet.height = context.canvas.height
		const sctx = sheet.getContext("2d")
		if (!sctx) return
		const density = context.canvas.width / p.width
		for (const s of screens) {
			sctx.setTransform(1, 0, 0, 1, 0, 0)
			sctx.clearRect(0, 0, sheet.width, sheet.height)
			sctx.setTransform(density, 0, 0, density, 0, 0)
			const ink = `rgb(${s.ink[0]},${s.ink[1]},${s.ink[2]})`
			sctx.strokeStyle = ink
			sctx.fillStyle = ink
			sctx.lineJoin = "round"
			if (s.kind === "rings") drawRings(sctx, s)
			else if (s.kind === "lines") drawLines(sctx, s)
			else drawRays(sctx, s)
			context.save()
			context.setTransform(1, 0, 0, 1, 0, 0)
			context.globalCompositeOperation = "multiply"
			context.globalAlpha = 0.9
			context.drawImage(sheet, 0, 0)
			context.restore()
		}

		// Fine grain
		const image = context.getImageData(
			0,
			0,
			context.canvas.width,
			context.canvas.height,
		)
		const data = image.data
		let state = seed + 1
		for (let i = 0; i < data.length; i += 4) {
			state = (Math.imul(state, 1664525) + 1013904223) | 0
			const n = ((state >>> 8) / 16777216 - 0.5) * 18
			data[i] += n
			data[i + 1] += n
			data[i + 2] += n
		}
		context.putImageData(image, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_moire",
	})
}

new p5(sketch)
