import type p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "./index.ts"
import { simplexNoise } from "./simplexNoise.ts"

// Shared by rectis, rima, sandilas, sandilas2, sansa and sansiedad:
// palette blending, a 960 x 960 drawing space on a 2D context, progressive drawing,
// and the noise-bent line of sansa and sansiedad.

export type Rgb = [number, number, number]

// Drawn in a 960 x 960 space, scaled to cover the canvas
export const SPACE = 960

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 200

export const toRgb = (p: p5, colors: string[]): Rgb[] =>
	colors.map((hex): Rgb => {
		const c = p.color(hex)
		return [p.red(c), p.green(c), p.blue(c)]
	})

export const rgba = (c: Rgb, a = 255): string =>
	`rgba(${c[0]},${c[1]},${c[2]},${a / 255})`

export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
]

// Blends two neighboring palette colors; pwr sharpens the transition
export const getColorAt = (palette: Rgb[], value: number, pwr = 1): Rgb => {
	const n = palette.length
	const v = Math.abs(value) % n
	const c1 = palette[Math.floor(v) % n]
	const c2 = palette[Math.floor(v + 1) % n]
	return mix(c1, c2, (v % 1) ** pwr)
}

// Maps the 960 x 960 space onto the canvas, centered and covering it
export const setSpaceTransform = (
	p: p5,
	ctx: CanvasRenderingContext2D,
): void => {
	const unit = p.max(p.width, p.height) / SPACE
	const density = p.pixelDensity()
	ctx.setTransform(
		unit * density,
		0,
		0,
		unit * density,
		(p.width - SPACE * unit) * 0.5 * density,
		(p.height - SPACE * unit) * 0.5 * density,
	)
}

// Runs a drawing generator over several frames; the canvas reports when it is done
export const createProgressive = (
	p: p5,
	getCtx: () => CanvasRenderingContext2D,
	budget = FRAME_BUDGET,
): ((paint: () => Generator<void>) => void) => {
	let running: Generator<void> | null = null
	p.draw = (): void => {
		if (!running) return
		const ctx = getCtx()
		const start = performance.now()
		setSpaceTransform(p, ctx)
		while (performance.now() - start < budget) {
			if (running.next().done) {
				running = null
				ctx.canvas.dataset.done = "true"
				p.noLoop()
				return
			}
		}
	}
	return (paint) => {
		getCtx().canvas.dataset.done = "false"
		running = paint()
		p.loop()
	}
}

// A line from (x1, y1) to (x2, y2) bent by simplex noise, then rotated and stretched
// so it still joins both ends
export const noiseLinePath = (
	ctx: CanvasRenderingContext2D,
	x1: number,
	y1: number,
	x2: number,
	y2: number,
	options: {
		det: number
		seed: number
		offset: number
		turns: number
		step: number
		project?: (x: number, y: number) => [number, number]
	},
): void => {
	const lar = Math.floor(Math.hypot(x2 - x1, y2 - y1))
	const desAng = Math.atan2(y2 - y1, x2 - x1)
	const dx = x1 * options.offset
	const dy = y1 * options.offset
	const xs: number[] = [0]
	const ys: number[] = [0]
	let ix = 0
	let iy = 0
	for (let k = 0; k < lar * 0.8; k++) {
		const ang =
			(simplexNoise(
				dx + options.seed * 0.02 + ix * options.det,
				dy + iy * options.det,
			) *
				2 -
				1) *
				Math.PI *
				options.turns +
			desAng
		ix += Math.cos(ang) * options.step
		iy += Math.sin(ang) * options.step
		xs.push(ix)
		ys.push(iy)
	}
	const last = xs.length - 1
	const dis = Math.hypot(xs[last], ys[last])
	const rot = -Math.atan2(ys[last], xs[last]) + desAng
	const scale = dis > 0 ? lar / dis : 1
	const cos = Math.cos(rot) * scale
	const sin = Math.sin(rot) * scale
	ctx.beginPath()
	for (let k = 0; k <= last; k++) {
		let px = x1 + xs[k] * cos - ys[k] * sin
		let py = y1 + xs[k] * sin + ys[k] * cos
		if (options.project) [px, py] = options.project(px, py)
		if (k === 0) ctx.moveTo(px, py)
		else ctx.lineTo(px, py)
	}
}

// sandilas: a rotated grid of identical tiles, each a disc under a scrambled checkerboard;
// withInnerDisc adds a third, smaller disc (sandilas2)
export const createSandilas =
	(algorithmName: string, withInnerDisc: boolean) =>
	(p: p5): void => {
		let seed: number
		let palette: Rgb[] = []
		let ctx: CanvasRenderingContext2D

		p.setup = async (): Promise<void> => {
			const dimensions = getCanvasDimensions(p)
			p.createCanvas(dimensions.width, dimensions.height, p.P2D)
			p.pixelDensity(2)
			p.noLoop()
			ctx = p.drawingContext as CanvasRenderingContext2D
			palette = toRgb(p, await getColorPalette())
			seed = p.floor(p.random(999999))
			generate()
		}

		const rcol = (): string => rgba(palette[p.floor(p.random(palette.length))])

		const disc = (x: number, y: number, s: number): void => {
			ctx.beginPath()
			ctx.arc(x, y, s / 2, 0, Math.PI * 2)
			ctx.fill()
		}

		const square = (x: number, y: number, s: number): void => {
			ctx.fillRect(x - s / 2, y - s / 2, s, s)
		}

		const generate = (): void => {
			p.randomSeed(seed)
			p.noiseSeed(seed)
			ctx.resetTransform()
			ctx.fillStyle = "#000"
			ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
			setSpaceTransform(p, ctx)

			const size = SPACE * 0.2
			const cc = p.floor(p.random(60, 90) * 0.15)
			const ss = size / cc
			ctx.translate(SPACE * 0.5, SPACE * 0.5)
			ctx.rotate(Math.PI * 0.25)

			const div = 8
			for (let l = 0; l < div; l++) {
				for (let k = 0; k < div; k++) {
					// Every tile replays the same random sequence
					p.randomSeed(seed)
					ctx.save()
					ctx.translate((k - div * 0.5) * size, (l - div * 0.5) * size)
					ctx.fillStyle = rcol()
					disc(0, 0, size * 0.9)
					ctx.fillStyle = rcol()
					disc(0, 0, size * 0.8)
					if (withInnerDisc) {
						ctx.fillStyle = rcol()
						disc(0, 0, size * 0.4)
					}
					ctx.fillStyle = rcol()
					disc(size * 0.5, size * 0.5, size * 0.2)
					for (let j = 0; j < cc; j++) {
						for (let i = 0; i < cc; i++) {
							if (p.random(1) < 0.1) continue
							let xx = ss * (i - cc * 0.5)
							let yy = ss * (j - cc * 0.5)
							if (i % 2 === 0) xx *= -1
							if (j % 2 === i % 2) yy *= -1
							ctx.fillStyle = rcol()
							square(xx, yy, ss)
							ctx.fillStyle = rcol()
							square(xx, yy, ss * 0.5)
						}
					}
					ctx.fillStyle = "#000"
					for (let i = 0; i < 20; i++) {
						const xx = ss * (p.floor(p.random(cc)) - cc * 0.5)
						const yy = ss * (p.floor(p.random(cc)) - cc * 0.5)
						square(xx, yy, ss)
					}
					ctx.restore()
				}
			}
		}

		p.keyPressed = setupKeyboardControls(p, {
			generateFn: () => {
				seed = p.floor(p.random(999999))
				generate()
			},
			algorithmName,
		})
	}
