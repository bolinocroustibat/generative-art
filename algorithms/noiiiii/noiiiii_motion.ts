import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Moving version of noiiiii: the same two bands of wavy strips. The phase of every strip's
// cosine advances by one turn per loop, the back band one way and the front band the other, so
// the waves travel through each other while the noise that bends them stays put. At time 0 it is
// the still's picture; it loops.

// Drawn 960 units high, scaled to the canvas; the strips span the whole width
const SPACE = 960

type Band = {
	osc1: number
	osc2: number
	pwr1: number
	towardCenter: boolean
	// Direction of travel: +1 or -1 turn per loop
	dir: number
	// Per strip: its color and the noise offset of every column
	strips: { color: string; offsets: Float32Array }[]
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let bands: Band[] = []
	let columns = 0
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		// Density 2 as in the still: the strips are thinner than a pixel, and at density 1 they
		// alias into a brighter, coarser picture. The 35 ribbons still draw well within a frame.
		p.pixelDensity(2)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	// A palette color, with the same random call as getRandomColor
	const pick = (): string => colors[p.floor(p.random(colors.length))]

	const makeBand = (
		cc: number,
		det: number,
		towardCenter: boolean,
		dir: number,
	): Band => {
		const w = columns
		const ss = w / cc
		const osc1 = p.random(1) * p.random(1)
		const osc2 = p.random(0.2) * p.random(1)
		const pwr1 = p.random(8, 12)
		const ampNoi = p.random(10)
		const strips: Band["strips"] = []
		for (let i = 1; i < cc; i++) {
			const color = pick()
			const offsets = new Float32Array(w)
			for (let j = 0; j < w; j++) {
				offsets[j] = (simplexNoise(j * det, i * det) * 2 - 1) * ss * ampNoi
			}
			strips.push({ color, offsets })
		}
		return { osc1, osc2, pwr1, towardCenter, dir, strips }
	}

	const build = (): void => {
		p.randomSeed(seed)
		columns = Math.round(p.width / (p.height / SPACE))
		bands = []
		bands.push(
			makeBand(
				Math.trunc(Math.trunc(p.random(120, 180)) / 10),
				p.random(0.004),
				false,
				1,
			),
		)
		p.random(120, 180)
		bands.push(makeBand(20, p.random(0.001), true, -1))
		ready = true
	}

	// Each strip is one ribbon: along its first edge, then back along its second
	const drawBand = (
		ctx: CanvasRenderingContext2D,
		band: Band,
		phase: number,
	): void => {
		const w = columns
		const half = SPACE * 0.5
		const top = new Float32Array(w)
		const bottom = new Float32Array(w)
		const shift = phase * band.dir
		const flat = new Float32Array(w)
		for (let j = 0; j < w; j++) {
			const v = Math.abs((j * 2) / w - 1)
			flat[j] = (band.towardCenter ? 1 - v : v) ** band.pwr1
		}
		band.strips.forEach((strip, k) => {
			const i = k + 1
			const base = i * band.osc1 + shift
			for (let j = 0; j < w; j++) {
				const n = strip.offsets[j]
				const y1 = (Math.cos(base + j * band.osc2 + n) * 0.5 + 0.5) * SPACE
				const y2 =
					(Math.cos(base + (j + 1) * band.osc2 + n) * 0.5 + 0.5) * SPACE
				const t = flat[j]
				top[j] = y1 + (half - y1) * t
				bottom[j] = y2 + (half - y2) * t
			}
			ctx.fillStyle = strip.color
			ctx.beginPath()
			ctx.moveTo(0, top[0])
			for (let j = 1; j < w; j++) ctx.lineTo(j, top[j])
			for (let j = w - 1; j >= 0; j--) ctx.lineTo(j, bottom[j])
			ctx.closePath()
			ctx.fill()
		})
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		p.resetMatrix()
		p.background(0)
		const scale = p.height / SPACE
		ctx.save()
		ctx.scale(scale, scale)
		for (const band of bands) drawBand(ctx, band, phase)
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "noiiiii/noiiiii_motion",
	})
}

new p5(sketch)
