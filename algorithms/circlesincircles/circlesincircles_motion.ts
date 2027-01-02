import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of circlesincircles: the same ring of thin circles. Each circle's colour bands
// travel around it, one repeat of the pattern per loop. Every circle is one stroke of a shared
// conic gradient, turned to its own offset, so hundreds of circles stay cheap. At time 0 it is
// the still's picture; it loops.

type Rgb = [number, number, number]

// Segments of a circle in the colour pattern
const SUB = 360

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ready = false
	let gradient: CanvasGradient
	let cc = 1
	let dc = 1
	let d = 0
	let r = 0
	let s = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		// Density 2 like the still: its circles are 1 px lines
		p.pixelDensity(2)
		p.frameRate(30)
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const getColor = (value: number): Rgb => {
		const v = value % colors.length
		const c1 = colors[p.floor(v % colors.length)]
		const c2 = colors[p.floor((v + 1) % colors.length)]
		const m = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * m,
			c1[1] + (c2[1] - c1[1]) * m,
			c1[2] + (c2[2] - c1[2]) * m,
		]
	}

	const build = (): void => {
		p.randomSeed(seed)

		// Drawn in a 960 x 960 space: sizes follow the short side
		const unit = p.min(p.width, p.height) / 960
		p.random(0.6, 1.4)
		p.random(0.0, 0.3)
		const r1 = 960 * 1.5 * unit
		const r2 = 0
		s = (r1 - r2) * 0.5
		r = (r1 + r2) * 0.5

		cc = p.floor(3 + p.pow(p.random(30), p.random(0.5, 2)))
		dc = p.floor(p.random(1, p.random(1, 40 * p.random(1))))
		d = (SUB / cc) * p.floor(p.random(0, 30))

		// The colour pattern around a circle as one conic gradient, sampled at segment centres (a
		// segment shows the colour of its start); circle i shows it turned back by i * d segments
		const ctx = p.drawingContext as CanvasRenderingContext2D
		gradient = ctx.createConicGradient(0, 0, 0)
		const steps = SUB * 2
		for (let k = 0; k <= steps; k++) {
			const col = getColor(
				p.map((k / 2 - 0.5 + SUB) % SUB, 0, SUB, 0, colors.length * dc),
			)
			gradient.addColorStop(
				k / steps,
				`rgba(${col[0]}, ${col[1]}, ${col[2]}, ${240 / 255})`,
			)
		}
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const density = p.pixelDensity()
		// One repeat of the pattern per loop: SUB / dc segments
		const shift = (loopPhase(p) / (Math.PI * 2)) * (SUB / dc)
		const da = (Math.PI * 2) / SUB
		const da2 = (Math.PI * 2) / cc
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "#000"
		ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
		ctx.lineWidth = 1
		ctx.strokeStyle = gradient
		for (let i = 0; i < cc; i++) {
			const x = p.width / 2 + Math.cos(da2 * i) * r * 0.5
			const y = p.height / 2 + Math.sin(da2 * i) * r * 0.5
			const a = -(i * d + shift) * da
			const c = Math.cos(a) * density
			const sn = Math.sin(a) * density
			ctx.setTransform(c, sn, -sn, c, x * density, y * density)
			ctx.beginPath()
			ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2)
			ctx.stroke()
		}
		ctx.setTransform(density, 0, 0, density, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "circlesincircles/circlesincircles_motion",
	})
}

new p5(sketch)
