import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import blurSource from "./blur.frag?raw"

// Moving version of valval: the same grid of faint white lines and pairs of fading light beams,
// blurred. Each pair of beams slowly opens and closes about its middle, and turns a little, at
// its own pace. At time 0 it is the still's picture; it loops.

// How far each beam's edge swings, and how far the pair turns, in radians
const OPEN = 0.3
const TURN = 0.12

type Beam = {
	x: number
	y: number
	a1: number
	a2: number
	dis: number
	inner: p5.Color
	outer: p5.Color
	middle: p5.Color
	open: number
	turn: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let blur: p5.Shader
	let background: p5.Color
	let lines: { val: number; h: number; v: number }[] = []
	let beams: Beam[] = []
	let it = 0
	let dt = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		blur = p.createFilterShader(blurSource)
		seed = p.floor(p.random(999999))
		build()
	}

	const withAlpha = (hex: string, alpha: number): p5.Color => {
		const c = p.color(hex)
		return p.color(p.red(c), p.green(c), p.blue(c), alpha)
	}

	// A grid of faint white lines and pairs of fading light beams snapped to it, then blurred
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = getRandomColor(p, colors)
		const size = p.max(p.width, p.height)
		const cc = 29
		const ss = size / cc
		lines = []
		for (let i = 0; i < cc; i++) {
			const val = (i + 0.5) * ss
			const h = p.random(200)
			const v = p.random(200)
			lines.push({ val, h, v })
		}

		beams = []
		for (let i = 0; i < 20; i++) {
			const a1 = p.PI * p.random(1.0, 1.5)
			const a2 = p.PI * p.random(1.5, 2.0)
			const col = colors[p.floor(p.random(colors.length))]
			let xx = p.random(p.width)
			let yy = p.random(p.height)
			xx = xx - (xx % ss) + ss * 0.5
			yy = yy - (yy % ss) + ss * 0.5
			const dis = size * p.random(0.2, 0.5)
			beams.push({
				x: xx,
				y: yy,
				a1,
				a2,
				dis,
				inner: withAlpha(col, 180),
				outer: withAlpha(col, 0),
				middle: withAlpha(col, 20),
				open: 0,
				turn: 0,
			})
		}
		it = p.random(100)
		dt = p.random(0.01)
		// Drawn after the picture's random calls: each pair's phases
		for (const beam of beams) {
			beam.open = p.random(p.TWO_PI)
			beam.turn = p.random(p.TWO_PI)
		}
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		p.background(background)
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)

		p.strokeWeight(1)
		for (const l of lines) {
			p.stroke(255, l.h)
			p.line(0, l.val, p.width, l.val)
			p.stroke(255, l.v)
			p.line(l.val, 0, l.val, p.height)
		}

		p.noStroke()
		for (const b of beams) {
			const open = (Math.sin(phase + b.open) - Math.sin(b.open)) * 0.5 * OPEN
			const turn = (Math.sin(phase + b.turn) - Math.sin(b.turn)) * 0.5 * TURN
			const ca = p.lerp(b.a1, b.a2, 0.5) + turn
			const half = Math.max(0.02, (b.a2 - b.a1) * 0.5 + open)
			p.beginShape(p.TRIANGLES)
			for (const a of [ca - half, ca + half]) {
				p.fill(b.inner)
				p.vertex(b.x, b.y)
				p.fill(b.outer)
				p.vertex(b.x + p.cos(a) * b.dis, b.y + p.sin(a) * b.dis)
				p.fill(b.middle)
				p.vertex(b.x + p.cos(ca) * b.dis, b.y + p.sin(ca) * b.dis)
			}
			p.endShape()
		}
		p.pop()
		gl.enable(gl.DEPTH_TEST)

		for (let i = 0; i < 4; i++) {
			blur.setUniform("time", it + i * dt)
			const blurAmp = 0.0001 + i * 0.0001
			blur.setUniform("direction", [blurAmp, 0])
			p.filter(blur)
			blur.setUniform("direction", [0, blurAmp])
			p.filter(blur)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "valval_motion",
	})
}

new p5(sketch)
