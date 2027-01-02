import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	getColorAt,
	type Rgb,
	rgba,
	SPACE,
	setSpaceTransform,
	toRgb,
} from "../../helpers/sansa.ts"

// Moving version of rectis: the same split squares and discs. Each skewed square turns inside its
// cell by a quarter turn per loop, its corners sliding along the cell's sides; its pace rises and
// falls in slow waves that cross the grid. At time 0 it is the still's picture; it loops.

// How much a square's pace varies along the waves, in quarter turns
const WAVE = 0.12
// Spatial scale of the noise that sets the waves' phases
const WAVE_DETAIL = 0.004

type Rect = { x: number; y: number; w: number; h: number }

// A skewed square: its cell, its slide (−0.5 to 0 in the still), colors and wave phase
type Diamond = {
	x: number
	y: number
	w: number
	h: number
	d: number
	fill: string
	disc: string
	dot: string
	phase: number
}

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let diamonds: Diamond[] = []
	let background: HTMLCanvasElement | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		palette = toRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]
	const getColor = (v: number): Rgb => getColorAt(palette, v, 6)

	const ellipse = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		w: number,
		h: number,
	): void => {
		ctx.beginPath()
		ctx.ellipse(x, y, Math.abs(w) / 2, Math.abs(h) / 2, 0, 0, Math.PI * 2)
		ctx.fill()
	}

	// The still's random calls, in the same order: the squares and discs go to a background
	// canvas, the skewed squares are stored
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		background = document.createElement("canvas")
		background.width = p.width
		background.height = p.height
		const ctx = background.getContext("2d")
		if (!ctx) return
		ctx.fillStyle = rgba(palette[0])
		ctx.fillRect(0, 0, p.width, p.height)
		setSpaceTransform(p, ctx)
		ctx.translate(SPACE * 0.5, SPACE * 0.5)

		// Split random squares into four quarters
		const rects: Rect[] = [{ x: 0, y: 0, w: SPACE - 20, h: SPACE - 20 }]
		const sub = p.floor(p.random(90, 120) * 3)
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			const nw = r.w * 0.5
			const nh = r.h * 0.5
			if (nw < 5 || nh < 5) continue
			rects.push({ x: r.x - nw * 0.5, y: r.y - nh * 0.5, w: nw, h: nh })
			rects.push({ x: r.x + nw * 0.5, y: r.y - nh * 0.5, w: nw, h: nh })
			rects.push({ x: r.x + nw * 0.5, y: r.y + nh * 0.5, w: nw, h: nh })
			rects.push({ x: r.x - nw * 0.5, y: r.y + nh * 0.5, w: nw, h: nh })
			rects.splice(ind, 1)
		}

		const des = p.random(1000)
		const det = p.random(0.008, 0.014) * 0.4
		const desCol = p.random(1000)
		const detCol = p.random(0.004, 0.008) * 0.26
		const desH = p.random(1000)
		const detH = p.random(0.004, 0.008) * 0.6

		// Half of the squares, each with a disc of the next color
		ctx.fillStyle = rgba(rcol())
		for (const r of rects) {
			if (p.random(1) < 0.5) continue
			ctx.fillRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h)
			ctx.fillStyle = rgba(rcol())
			ellipse(ctx, r.x, r.y, r.w * 0.5, r.h * 0.5)
		}

		// Skewed squares with a disc and a dot where the noise is low
		diamonds = []
		for (const r of rects) {
			const { x, y } = r
			const d = p.noise(des + x * det, des + y * det) - 0.5
			if (d >= 0) continue
			const col =
				p.noise(desCol + x * detCol, desCol + y * detCol) * palette.length * 3
			const dc = p.noise(desH + x * detH, desH + y * detH) * 10
			const i = 0
			diamonds.push({
				x,
				y,
				w: r.w,
				h: r.h,
				d,
				fill: rgba(getColor(col + i * dc)),
				disc: rgba(getColor(col + i * dc + 1)),
				dot: rgba(getColor(col + i * dc + 2)),
				phase: 0,
			})
		}

		// Motion only: the waves' phases come from noise, after all of the still's random calls
		const wave = p.random(1000)
		for (const dm of diamonds) {
			dm.phase =
				p.noise(wave + dm.x * WAVE_DETAIL, wave + dm.y * WAVE_DETAIL) *
				p.TWO_PI *
				3
		}
	}

	p.draw = (): void => {
		if (!background) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(background, 0, 0)
		setSpaceTransform(p, ctx)
		ctx.translate(SPACE * 0.5, SPACE * 0.5)
		for (const dm of diamonds) {
			const { x, y } = dm
			let ww = dm.w
			let hh = dm.h
			// The slide d wraps from 0.5 back to −0.5: the same square, a quarter turn on
			const shift =
				phase / p.TWO_PI +
				WAVE * (Math.sin(phase + dm.phase) - Math.sin(dm.phase))
			const u = dm.d + 0.5 + shift
			const d = u - Math.floor(u) - 0.5

			ctx.fillStyle = dm.fill
			ctx.beginPath()
			ctx.moveTo(x - ww * d, y - hh * 0.5)
			ctx.lineTo(x + ww * 0.5, y - hh * d)
			ctx.lineTo(x + ww * d, y + hh * 0.5)
			ctx.lineTo(x - ww * 0.5, y + hh * d)
			ctx.closePath()
			ctx.fill()

			ww *= 0.5
			hh *= 0.5
			ctx.fillStyle = dm.disc
			ellipse(ctx, x, y, ww, hh)
			ctx.fillStyle = dm.dot
			ellipse(ctx, x, y, ww * 0.2, hh * 0.2)
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "rectis/rectis_motion",
	})
}

new p5(sketch)
