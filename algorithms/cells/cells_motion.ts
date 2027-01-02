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
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of cells: the same soft spots, each fading from its center to its edge. Every
// spot drifts on a small circle of its own, with its own start and direction, one turn per loop.
// At time 0 it is the still's picture; it loops.

type Rgb = [number, number, number]

type Spot = { x: number; y: number; r: number; inner: string; outer: string }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let background: Rgb = [0, 0, 0]
	let spots: Spot[] = []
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
		const count = p.round((1000 * p.width * p.height) / (span * span))

		spots = []
		for (let i = 0; i < count; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = span * p.random(0.4)
			const col = rcol()
			spots.push({
				x,
				y,
				r: s * 0.5,
				inner: rgba(col, p.random(250)),
				outer: rgba(col, 0),
			})
		}

		// Motion only, after the still's random calls
		orbits = spots.map(() => randomOrbit(p, span * 0.015, span * 0.05))
	}

	p.draw = (): void => {
		if (spots.length === 0) return
		const phase = loopPhase(p)
		p.background(background[0], background[1], background[2])
		for (let i = 0; i < spots.length; i++) {
			const spot = spots[i]
			const [dx, dy] = orbitOffset(orbits[i], phase)
			fillGradientRing(
				ctx,
				spot.x + dx,
				spot.y + dy,
				0,
				spot.r,
				spot.inner,
				spot.outer,
			)
		}
	}

	const rgba = (col: Rgb, alpha: number): string =>
		`rgba(${col[0]},${col[1]},${col[2]},${p.constrain(alpha, 0, 255) / 255})`

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "cells_motion",
	})
}

new p5(sketch)
