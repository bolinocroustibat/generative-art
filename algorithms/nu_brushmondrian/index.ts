import p5 from "p5"
import { createBrushTinter, loadBrushes2020 } from "../../helpers/brush2020.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// A Mondrian painted by hand. The canvas is split again and again, across its long side more
// often, at thirds or so; most rectangles stay the light color, a few take the others. Each
// rectangle is painted with rows of translucent textured dabs running one way, its color
// shifting a little from dab to dab, then the black lines are laid over in long strokes that
// wobble along their length. Painted over frames.

type Rect = { x: number; y: number; w: number; h: number }
type Segment = { x1: number; y1: number; x2: number; y2: number }
type Job =
	{ kind: "fill"; rect: Rect; color: Rgb } | { kind: "line"; segment: Segment }

const FRAME_BUDGET_MS = 30

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let brushes: HTMLImageElement[] = []
	let tint: (
		index: number,
		r: number,
		g: number,
		b: number,
	) => HTMLCanvasElement
	let jobs: Job[] = []
	let current = 0
	let ink: Rgb = [0, 0, 0]
	let unit = 1
	let lineWidth = 10

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		brushes = await loadBrushes2020()
		tint = createBrushTinter(brushes, 128)
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	// Colors are quantized so the tint cache stays small
	const jitter = (c: Rgb, amount: number): Rgb => [
		Math.round((c[0] + p.random(-amount, amount)) / 6) * 6,
		Math.round((c[1] + p.random(-amount, amount)) / 6) * 6,
		Math.round((c[2] + p.random(-amount, amount)) / 6) * 6,
	]

	const dab = (
		x: number,
		y: number,
		angle: number,
		length: number,
		thick: number,
		c: Rgb,
		alpha: number,
	): void => {
		const image = tint(p.floor(p.random(brushes.length)), c[0], c[1], c[2])
		context.globalAlpha = alpha
		context.save()
		context.translate(x, y)
		context.rotate(angle)
		context.drawImage(image, -length / 2, -thick / 2, length, thick)
		context.restore()
	}

	const paintRect = (rect: Rect, color: Rgb): void => {
		context.save()
		context.beginPath()
		context.rect(rect.x, rect.y, rect.w, rect.h)
		context.clip()
		// A flat underpaint, so the dabs only add texture
		context.globalAlpha = 0.75
		context.fillStyle = `rgb(${color[0]},${color[1]},${color[2]})`
		context.fillRect(rect.x, rect.y, rect.w, rect.h)
		const across = p.random(1) < 0.5
		const length = p.random(50, 90) * unit
		const thick = p.random(18, 28) * unit
		// Two coats: the second lighter and sparser
		for (let coat = 0; coat < 2; coat++) {
			const step = thick * (coat === 0 ? 0.45 : 0.8)
			const along = length * (coat === 0 ? 0.45 : 0.7)
			const w = across ? rect.w : rect.h
			const h = across ? rect.h : rect.w
			for (let b = -thick * 0.5; b < h + thick * 0.5; b += step) {
				for (let a = -length * 0.3; a < w + length * 0.3; a += along) {
					const u = a + p.random(-along, along) * 0.3
					const v = b + p.random(-step, step) * 0.3
					const x = across ? rect.x + u : rect.x + v
					const y = across ? rect.y + v : rect.y + u
					const angle = (across ? 0 : p.HALF_PI) + p.random(-0.08, 0.08)
					dab(
						x,
						y,
						angle,
						length * p.random(0.8, 1.2),
						thick * p.random(0.8, 1.2),
						jitter(color, coat === 0 ? 10 : 18),
						coat === 0 ? p.random(0.5, 0.8) : p.random(0.15, 0.3),
					)
				}
			}
		}
		context.restore()
	}

	const paintLine = (s: Segment): void => {
		const dx = s.x2 - s.x1
		const dy = s.y2 - s.y1
		const length = Math.hypot(dx, dy)
		const angle = Math.atan2(dy, dx)
		const nx = -dy / (length || 1)
		const ny = dx / (length || 1)
		for (let pass = 0; pass < 3; pass++) {
			const dabLength = p.random(60, 120) * unit
			const spacing = dabLength * 0.3
			let wobble = 0
			for (let t = -spacing; t < length + spacing; t += spacing) {
				wobble += p.random(-0.4, 0.4) * unit
				wobble *= 0.9
				const x = s.x1 + (dx / length) * t + nx * wobble
				const y = s.y1 + (dy / length) * t + ny * wobble
				dab(
					x,
					y,
					angle + p.random(-0.02, 0.02),
					dabLength,
					lineWidth * p.random(1.3, 1.8),
					jitter(ink, 8),
					p.random(0.5, 0.8),
				)
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		unit = p.height / 960
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		ink = sorted[0]
		const light = sorted[sorted.length - 1]
		const accents = sorted.slice(1, -1)
		if (accents.length === 0) accents.push(light)
		lineWidth = p.random(9, 16) * unit

		context.globalAlpha = 1
		context.fillStyle = `rgb(${light[0]},${light[1]},${light[2]})`
		context.fillRect(0, 0, p.width, p.height)

		// Splits at roughly a third or a half, never too thin
		let rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		const segments: Segment[] = []
		const splits = p.floor(p.random(6, 16))
		const minSize = 70 * unit
		for (let i = 0; i < splits; i++) {
			const index = p.floor(p.random(rects.length))
			const r = rects[index]
			const vertical = r.w > r.h ? p.random(1) < 0.75 : p.random(1) < 0.25
			const size = vertical ? r.w : r.h
			const at =
				size * p.random([1 / 3, 1 / 2, 2 / 3, 0.25, 0.75]) +
				p.random(-0.04, 0.04) * size
			if (at < minSize || size - at < minSize) continue
			if (vertical) {
				rects.splice(
					index,
					1,
					{ x: r.x, y: r.y, w: at, h: r.h },
					{ x: r.x + at, y: r.y, w: r.w - at, h: r.h },
				)
				segments.push({ x1: r.x + at, y1: r.y, x2: r.x + at, y2: r.y + r.h })
			} else {
				rects.splice(
					index,
					1,
					{ x: r.x, y: r.y, w: r.w, h: at },
					{ x: r.x, y: r.y + at, w: r.w, h: r.h - at },
				)
				segments.push({ x1: r.x, y1: r.y + at, x2: r.x + r.w, y2: r.y + at })
			}
		}
		rects = p.shuffle(rects)
		// About a third of the rectangles take an accent, the smaller ones more often
		jobs = rects.map((rect): Job => {
			const small = (rect.w * rect.h) / (p.width * p.height) < 0.06
			const accent = p.random(1) < (small ? 0.45 : 0.25)
			return { kind: "fill", rect, color: accent ? p.random(accents) : light }
		})
		for (const segment of segments) jobs.push({ kind: "line", segment })
		current = 0
		context.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (brushes.length === 0) return
		const start = performance.now()
		while (
			current < jobs.length &&
			performance.now() - start < FRAME_BUDGET_MS
		) {
			const job = jobs[current]
			if (job.kind === "fill") paintRect(job.rect, job.color)
			else paintLine(job.segment)
			current++
		}
		context.globalAlpha = 1
		if (current >= jobs.length) {
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_brushmondrian",
	})
}

new p5(sketch)
