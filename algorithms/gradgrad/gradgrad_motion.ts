import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of gradgrad: the same forty translucent bands, plain fades or checkerboards
// fading from top to bottom. Each band swings slowly about its anchor by a few degrees, on its own
// rhythm, so the checkerboards slide across one another. At time 0 it is the still's picture; it
// loops.

// Drawn in a 960 px square space, scaled to fit the canvas
const BASE = 960

type Band = {
	x: number
	y: number
	a: number
	// Cells (or the whole band) in its own frame, filled with one vertical fade
	shape: Path2D
	fill: CanvasGradient
	// Swing in radians, and its phase
	swing: number
	phase: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let bands: Band[] = []
	let background = "#000"
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const rgba = (c: p5.Color, alpha: number): string => {
		const a = p.constrain(alpha, 0, 255) / 255
		return `rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${a})`
	}

	const build = (): void => {
		p.randomSeed(seed)
		bands = []

		unit = p.min(p.width, p.height) / BASE
		const W = p.width / unit
		const H = p.height / unit
		const bg = rcol()
		background = `rgb(${p.red(bg)},${p.green(bg)},${p.blue(bg)})`

		const diag = p.sqrt(W * W + H * H)
		const built: Band[] = []
		for (let i = 0; i < 40; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const a = p.random(p.TWO_PI)
			const hh = BASE * 0.2 * p.random(0.1, 1)
			const col = rcol()
			const alp = p.random(500 * p.random(1))

			const cw = p.floor(p.random(6, 130))
			const ch = p.floor(p.random(6, 30))
			const sw = (diag * 2) / cw
			const sh = hh / ch

			const shape = new Path2D()
			let fill: CanvasGradient
			if (p.random(1) < 0.5) {
				fill = ctx.createLinearGradient(0, -hh, 0, hh)
				// One fade over the whole band, with its alpha clamped at the ends
				fill.addColorStop(0, rgba(col, 0))
				fill.addColorStop(1, rgba(col, alp))
				shape.rect(-diag, -hh, diag * 2, hh * 2)
			} else {
				// Every other cell of a checkerboard. Each row fades from map(k) to map(k + 1),
				// both clamped: a linear ramp from 0 to alp, except for the row where it passes 255,
				// which fades to 255 and stays there below. The rows fill the top half only.
				fill = ctx.createLinearGradient(0, -hh, 0, 0)
				fill.addColorStop(0, rgba(col, 0))
				if (alp > 255) {
					const k = Math.floor((255 * ch) / alp)
					if (k > 0)
						fill.addColorStop(k / ch, rgba(col, p.map(k, 0, ch, 0, alp)))
					fill.addColorStop(Math.min(1, (k + 1) / ch), rgba(col, 255))
				}
				fill.addColorStop(1, rgba(col, alp))
				for (let k = 0; k < ch; k++) {
					for (let j = 0; j < cw; j++) {
						if ((j + k) % 2 === 0) continue
						shape.rect(-diag + j * sw, -hh + k * sh, sw, sh)
					}
				}
			}
			built.push({ x, y, a, shape, fill, swing: 0, phase: 0 })
		}

		// Motion only, after every random call of the still
		for (const band of built) {
			band.swing = p.random(0.02, 0.06) * (p.random(1) < 0.5 ? -1 : 1)
			band.phase = p.random(p.TWO_PI)
		}
		bands = built
	}

	p.draw = (): void => {
		if (bands.length === 0) return
		const loop = loopPhase(p)
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		for (const band of bands) {
			const a =
				band.a +
				(Math.sin(loop + band.phase) - Math.sin(band.phase)) * band.swing
			const c = Math.cos(a) * unit
			const s = Math.sin(a) * unit
			ctx.setTransform(c, s, -s, c, band.x * unit, band.y * unit)
			ctx.fillStyle = band.fill
			ctx.fill(band.shape)
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "gradgrad_motion",
	})
}

new p5(sketch)
