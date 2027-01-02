import p5 from "p5"
import {
	fillGradientRing,
	type Orbit,
	orbitOffset,
	randomOrbit,
} from "../../helpers/glowDrift.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of circir: the same glowing circles, each a translucent disc lit from the edge,
// shaded inside and wrapped in a dark halo. Every circle drifts on a small circle of its own, with
// its own start and direction, one turn per loop. At time 0 it is the still's picture; it loops.

type Rgb = [number, number, number]

type Circle = {
	x: number
	y: number
	s: number
	fill: string
	rim: string
	clear: string
}

const BLACK_CLEAR = "rgba(0,0,0,0)"
const BLACK_SHADE = `rgba(0,0,0,${20 / 255})`

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let background: Rgb = [0, 0, 0]
	let circles: Circle[] = []
	let orbits: Orbit[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		palette = colors.map((hex): Rgb => {
			const color = p.color(hex)
			return [p.red(color), p.green(color), p.blue(color)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rcol()

		// Drawn for a 960 px square: sizes follow the short side, the count follows the area
		const span = p.min(p.width, p.height)
		const unit = span / 960
		const cc = p.round((1000 * p.width * p.height) / (span * span))

		circles = []
		for (let i = 0; i < cc; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			// Overwritten size, its random calls are kept
			p.random(0.2)
			p.random(1)
			const interpolated = getInterpolatedColor(
				p,
				colors,
				p.random(colors.length),
			)
			const col: Rgb = [
				p.red(interpolated),
				p.green(interpolated),
				p.blue(interpolated),
			]
			const s = p.random(120) * unit
			circles.push({
				x,
				y,
				s,
				fill: rgba(col, 120),
				rim: rgba(col, 120),
				clear: rgba(col, 0),
			})
		}

		// Motion only, after the still's random calls
		orbits = circles.map(() => randomOrbit(p, 4 * unit, 12 * unit))
	}

	p.draw = (): void => {
		if (circles.length === 0) return
		const phase = loopPhase(p)
		ctx.fillStyle = `rgb(${background[0]},${background[1]},${background[2]})`
		ctx.fillRect(0, 0, p.width, p.height)
		for (let i = 0; i < circles.length; i++) {
			const c = circles[i]
			const [dx, dy] = orbitOffset(orbits[i], phase)
			const x = c.x + dx
			const y = c.y + dy
			const r = c.s * 0.5
			if (r > 0) {
				ctx.fillStyle = c.fill
				ctx.beginPath()
				ctx.arc(x, y, r, 0, Math.PI * 2)
				ctx.fill()
			}
			fillGradientRing(ctx, x, y, r, 0, c.rim, c.clear)
			fillGradientRing(ctx, x, y, r, 0, BLACK_CLEAR, BLACK_SHADE)
			fillGradientRing(ctx, x, y, r, r * 2, BLACK_SHADE, BLACK_CLEAR)
		}
	}

	const rgba = (col: Rgb, alpha: number): string =>
		`rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${p.constrain(alpha, 0, 255) / 255})`

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "circir_motion",
	})
}

new p5(sketch)
