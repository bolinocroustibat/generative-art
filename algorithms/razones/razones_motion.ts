import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { createMovingWarp, createWarp, rgba } from "../../helpers/qudes.ts"

// Moving version of razones: the same checkerboard of discs and the same quadtree of targets,
// seen through the same noise warp. The two noise fields of the warp (the direction and the
// length of each push) drift along small circles, so the discs and squares swim and wobble.
// At time 0 it is the still's picture; it loops.

// Radius of the circles the two warp fields drift along, in noise units
const ANGLE_DRIFT = 0.04
const LENGTH_DRIFT = 0.15
// Length of the warp's push, in units
const AMPLITUDE = 48
// Spacing of the grid the change of the warp is sampled on, in units, and its margin
const STEP = 10
const MARGIN = 120

type Rect = { x: number; y: number; w: number; h: number }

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
		const { circle, vrect, setFill, setStroke } = moving

		// Checkerboard of warped black and white discs with a colored dot
		const cc = p.floor(p.random(120, 180) * 0.15)
		const ww = width / cc
		const hh = height / cc
		for (let j = -5; j < cc + 5; j++) {
			for (let i = -5; i < cc + 5; i++) {
				setFill((i + j) % 2 === 0 ? "#000" : "#fff")
				circle(i * ww, j * hh, p.min(ww, hh) * 0.98)
				setFill(rcol())
				circle(i * ww, j * hh, p.min(ww, hh) * 0.28)
				if (p.random(1) < 0.9) continue
				setFill(rcol())
				vrect(i * ww, j * hh, ww * 0.98, hh * 0.98)
			}
		}

		// Random quadtree, one target of discs and squares per cell
		const rects: Rect[] = [
			{ x: width * 0.5, y: height * 0.5, w: width, h: height },
		]
		const sub = p.floor(p.random(200))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const w1 = r.w * 0.5
			const w2 = r.w - w1
			const h1 = r.h * 0.5
			const h2 = r.h - h1
			rects.push({
				x: r.x - r.w * 0.5 + w1 * 0.5,
				y: r.y - r.h * 0.5 + h1 * 0.5,
				w: w1,
				h: h1,
			})
			rects.push({
				x: r.x + r.w * 0.5 - w2 * 0.5,
				y: r.y - r.h * 0.5 + h1 * 0.5,
				w: w2,
				h: h1,
			})
			rects.push({
				x: r.x + r.w * 0.5 - w2 * 0.5,
				y: r.y + r.h * 0.5 - h2 * 0.5,
				w: w2,
				h: h2,
			})
			rects.push({
				x: r.x - r.w * 0.5 + w1 * 0.5,
				y: r.y + r.h * 0.5 - h2 * 0.5,
				w: w1,
				h: h2,
			})
			rects.splice(ind, 1)
		}

		for (const r of rects) {
			setStroke(rgba(p, rcol(), 24))
			setFill(rcol())
			circle(r.x, r.y, p.min(r.w, r.h) * 0.8)
			setFill(rcol())
			p.random(1)
			vrect(r.x, r.y, r.w * 0.5, r.h * 0.5)
			setFill(rcol())
			circle(r.x, r.y, p.min(r.w, r.h) * 0.49)
			setFill(rcol())
			if (p.random(1) < 0.1) vrect(r.x, r.y, r.w * 0.1, r.h * 0.1)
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
		algorithmName: "razones_motion",
	})
}

new p5(sketch)
