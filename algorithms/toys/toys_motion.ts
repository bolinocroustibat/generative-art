import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of toys: the same gradient bars, discs and soft shadows over a vertical gradient.
// Each bar slides back and forth along its own axis (multiples of 45°) in a slow swing with a
// phase of its own, its shadow with it; the discs stay in place. At time 0 it is the still's
// picture; it loops.

// Slide of a bar: a share of its length, at most this share of the canvas width
const SLIDE = 0.12
const MAX_SLIDE = 0.07

type Rgb = [number, number, number]

type Shape =
	| {
			kind: "bar"
			x: number
			y: number
			angle: number
			fills: (string | CanvasGradient)[]
			paths: Path2D[]
			slide: number
			offset: number
	  }
	| { kind: "disc"; fills: (string | CanvasGradient)[]; paths: Path2D[] }

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ready = false
	let background: CanvasGradient
	let shapes: Shape[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Sizes follow the canvas width
		const size = p.width

		const top = rcol()
		const bottom = rcol()
		background = ctx.createLinearGradient(0, 0, 0, p.height)
		background.addColorStop(0, rgba(top, 255))
		background.addColorStop(1, rgba(bottom, 255))

		shapes = []
		// Consumed and never used
		p.floor(p.random(10, p.random(20, 1200)))
		for (let i = 0; i < 50; i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			const w = p.random(size * 2) * p.random(1)
			const h = w * p.random(0.015, 0.1)
			const angle = p.HALF_PI * 0.5 * p.floor(p.random(8))

			// A bar and its shadow, in the bar's own frame
			const left = rcol()
			const right = rcol()
			const gradient = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0)
			gradient.addColorStop(0, rgba(left, 255))
			gradient.addColorStop(1, rgba(right, 255))
			const rect = new Path2D()
			rect.rect(-w * 0.5, -h * 0.5, w, h)
			const bar = {
				kind: "bar" as const,
				x,
				y,
				angle,
				fills: [gradient] as (string | CanvasGradient)[],
				paths: [rect],
				slide: w,
				offset: 0,
			}
			srect(bar.fills, bar.paths, w, h, Math.min(w, h) * 1.8, rcol(), 20, 0)
			shapes.push(bar)

			x = p.random(p.width)
			y = p.random(p.height)
			const s = p.random(size / 2) * p.random(1) * p.random(1)
			const disc = new Path2D()
			disc.arc(x, y, s * 0.5, 0, p.TAU)
			const fills: (string | CanvasGradient)[] = [rgba(rcol(), 255)]
			const paths = [disc]
			arc2(fills, paths, x, y, s, s * 1.8, rcol(), 30, 0)
			shapes.push({ kind: "disc", fills, paths })
		}

		// Motion only, after all of the still's random calls
		for (const shape of shapes) {
			if (shape.kind !== "bar") continue
			const amp = Math.min(shape.slide * SLIDE, p.width * MAX_SLIDE)
			shape.slide = amp * p.random(0.5, 1) * (p.random(1) < 0.5 ? -1 : 1)
			shape.offset = p.random(p.TWO_PI)
		}
		ready = true
	}

	// Shadow around a centered w x h rectangle: four trapezoids fading from alp1 to alp2
	const srect = (
		fills: (string | CanvasGradient)[],
		paths: Path2D[],
		w: number,
		h: number,
		s: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const hw = w * 0.5
		const hh = h * 0.5
		const sides: [number, number, number, number][] = [
			// [inner x, inner y, outer x, outer y] gradient endpoints
			[-hw, 0, -hw - s, 0],
			[0, hh, 0, hh + s],
			[hw, 0, hw + s, 0],
			[0, -hh, 0, -hh - s],
		]
		const quads: [number, number][][] = [
			[
				[-hw, -hh],
				[-hw, hh],
				[-hw - s, hh + s],
				[-hw - s, -hh - s],
			],
			[
				[-hw, hh],
				[hw, hh],
				[hw + s, hh + s],
				[-hw - s, hh + s],
			],
			[
				[hw, hh],
				[hw, -hh],
				[hw + s, -hh - s],
				[hw + s, hh + s],
			],
			[
				[hw, -hh],
				[-hw, -hh],
				[-hw - s, -hh - s],
				[hw + s, -hh - s],
			],
		]
		for (let i = 0; i < 4; i++) {
			const [x1, y1, x2, y2] = sides[i]
			const gradient = ctx.createLinearGradient(x1, y1, x2, y2)
			gradient.addColorStop(0, rgba(col, alp1))
			gradient.addColorStop(1, rgba(col, alp2))
			const quad = new Path2D()
			for (const [vx, vy] of quads[i]) quad.lineTo(vx, vy)
			quad.closePath()
			fills.push(gradient)
			paths.push(quad)
		}
	}

	// Ring between diameters s1 (alpha alp1) and s2 (alpha alp2), with a linear fade
	const arc2 = (
		fills: (string | CanvasGradient)[],
		paths: Path2D[],
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = Math.abs(s1) * 0.5
		const r2 = Math.abs(s2) * 0.5
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		const ring = new Path2D()
		ring.arc(x, y, outer, 0, p.TAU)
		if (inner > 0) ring.arc(x, y, inner, p.TAU, 0, true)
		fills.push(gradient)
		paths.push(ring)
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		for (const shape of shapes) {
			if (shape.kind === "bar") {
				const shift =
					shape.slide *
					(Math.sin(phase + shape.offset) - Math.sin(shape.offset))
				ctx.setTransform(1, 0, 0, 1, shape.x, shape.y)
				ctx.rotate(shape.angle)
				ctx.translate(shift, 0)
			} else {
				ctx.setTransform(1, 0, 0, 1, 0, 0)
			}
			for (let i = 0; i < shape.paths.length; i++) {
				ctx.fillStyle = shape.fills[i]
				ctx.fill(shape.paths[i])
			}
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "toys_motion",
	})
}

new p5(sketch)
