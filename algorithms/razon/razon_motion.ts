import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { createMovingWarp, createWarp, rgba } from "../../helpers/qudes.ts"

// Moving version of razon: the same fine grid of outlined tiles under the same scattered
// squares, discs and drop shadows, seen through the same noise warp. The two noise fields of the
// warp (the direction and the length of each push) drift along small circles, so the grid
// ripples and the squares swim and wobble. At time 0 it is the still's picture; it loops.
// The tiles, tens of thousands, are drawn together: one fill per color, then one stroke.

// Radius of the circles the two warp fields drift along, in noise units
const ANGLE_DRIFT = 0.04
const LENGTH_DRIFT = 0.15
// Length of the warp's push, in units
const AMPLITUDE = 50
// Spacing of the grid the change of the warp is sampled on, in units, and its margin
const STEP = 10
const MARGIN = 120

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	const warp = createWarp(p, AMPLITUDE)
	const moving = createMovingWarp(p, warp, {
		amplitude: AMPLITUDE,
		angleDrift: ANGLE_DRIFT,
		lengthDrift: LENGTH_DRIFT,
		step: STEP,
		margin: MARGIN,
	})
	let ready = false
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)
		warp.reset()
		// Drawn in a space 960 units on the short side, scaled to the canvas
		unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit
		moving.begin(width, height)
		const { circle, vrect, setFill, setStroke, setGround } = moving
		setStroke("#000")

		// Fine grid of warped tiles, outlined in black
		const cc = p.floor(p.random(40, 50) * 4)
		const ww = width / cc
		const hh = height / cc
		setGround(true)
		for (let j = -5; j < cc + 5; j++) {
			for (let i = -5; i < cc + 5; i++) {
				setFill(rcol())
				vrect(i * ww, j * hh, ww * 0.6, hh * 0.6)
			}
		}
		setGround(false)

		// Scattered squares with a drop shadow and a disc
		for (let i = 0; i < 140; i++) {
			const x = p.random(width)
			const y = p.random(height)
			const s =
				width *
				p.random(0.1, 0.5) *
				p.random(1) *
				p.random(1) *
				p.random(0.5, 1)

			setFill("#000")
			vrect(x + 5, y + 5, s, s)
			setFill(rcol())
			vrect(x, y, s, s)

			setStroke(rgba(p, rcol(), 24))
			setFill(rcol())
			circle(x, y, s * 0.8)

			setFill(rcol())
			if (p.random(1) < 0.5) vrect(x, y, s * 0.5, s * 0.5)
			setFill(rcol())
			if (p.random(1) < 0.1) vrect(x, y, s * 0.1, s * 0.1)
		}
		moving.finish()
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		moving.draw(ctx, unit, loopPhase(p), "#fff")
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "razon_motion",
	})
}

new p5(sketch)
