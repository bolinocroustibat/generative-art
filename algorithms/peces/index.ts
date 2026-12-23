import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import blurSource from "./blur.frag?raw"

type Fish = {
	x: number
	y: number
	s: number
	vel: number
	time: number
	timeLife: number
	c1: number
	c2: number
	vc1: number
	vc2: number
	amp: number
	remove: boolean
	col1: p5.Color
	col2: p5.Color
	points: { x: number; y: number; ang: number }[]
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let blur: p5.Shader | null = null
	let fishes: Fish[] = []
	let des = 0
	let det = 0
	// The Processing sketch was 960 x 960
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// Fish bodies need per-vertex colors: WebGL draws them
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		blur = createProcessingFilter(p, blurSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / 960
		des = p.random(1000)
		det = p.random(0.004) / unit
		fishes = []
		// Processing's default gray: the sketch never clears the screen
		p.background(204)
		// Runs the first frames at once so a new seed opens on a school of fish
		for (let i = 0; i < 40; i++) step()
	}

	p.draw = (): void => {
		step()
	}

	const step = (): void => {
		if (!blur) return
		applyProcessingFilter(p, blur)

		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.push()
		// Processing P2D origin is the top-left corner
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()

		const margin = 100 * unit
		fishes.push(
			newFish(
				p.random(-margin, p.width + margin),
				p.random(-margin, p.height + margin),
				p.random(80, 240) * unit,
			),
		)

		p.noiseDetail(2)
		for (const f of fishes) {
			updateFish(f)
			showFish(f)
		}
		fishes = fishes.filter((f) => !f.remove)
		p.pop()
	}

	p.mousePressed = (): void => {
		fishes.push(newFish(p.mouseX, p.mouseY, p.random(20, 120) * unit))
	}

	const newFish = (x: number, y: number, s: number): Fish => {
		const black = p.color(0)
		return {
			x,
			y,
			s,
			vel: s * p.random(0.01, 0.04),
			time: 0,
			timeLife: p.random(4, 8),
			c1: p.random(colors.length),
			c2: p.random(colors.length),
			vc1: p.random(1) * p.random(1),
			vc2: p.random(1) * p.random(1),
			amp: 0,
			remove: false,
			col1: black,
			col2: black,
			points: [],
		}
	}

	const updateFish = (f: Fish): void => {
		const dir = p.noise(des + f.x * det, des + f.y * det) * p.TAU
		f.time += 1 / 60
		f.c1 += f.vc1
		f.c2 += f.vc2
		f.col1 = getInterpolatedColor(p, colors, f.c1)
		f.col2 = getInterpolatedColor(p, colors, f.c2)

		const pt = p.map(f.time, 0, f.timeLife, 0, 1) ** 1.2
		if (pt < 0.2) f.amp = p.map(pt, 0, 0.2, 0, 1)
		else if (pt > 0.7) f.amp = p.map(pt, 0.7, 1, 1, 0)
		else f.amp = 1

		f.x += p.cos(dir) * f.vel
		f.y += p.sin(dir) * f.vel

		f.points = []
		let xx = f.x
		let yy = f.y
		const sv = 10 * unit
		const cs = f.s / sv
		for (let i = 0; i <= cs; i++) {
			const ang = p.noise(des + xx * det, des + yy * det) * p.TAU
			f.points.push({ x: xx, y: yy, ang })
			xx += p.cos(ang + p.PI) * sv * f.amp
			yy += p.sin(ang + p.PI) * sv * f.amp
		}

		if (f.time > f.timeLife) f.remove = true
	}

	const showFish = (f: Fish): void => {
		const n = f.points.length
		if (n <= 0) return
		const ss = f.s * 0.2 * f.amp
		// The original outline goes down one side and back up the other:
		// a strip across both sides draws the same body
		p.beginShape(p.TRIANGLE_STRIP)
		for (let i = 0; i < n; i++) {
			const pt = f.points[i]
			const val = n > 1 ? p.map(i, n - 1, 0, 0, 1) : 1
			const a = val ** 0.7 * ss * 0.5
			p.fill(p.lerpColor(f.col1, f.col2, val))
			p.vertex(
				pt.x + p.cos(pt.ang + p.HALF_PI) * a,
				pt.y + p.sin(pt.ang + p.HALF_PI) * a,
			)
			p.vertex(
				pt.x + p.cos(pt.ang - p.HALF_PI) * a,
				pt.y + p.sin(pt.ang - p.HALF_PI) * a,
			)
		}
		p.endShape()
		// The head keeps the last fill of the body outline
		p.fill(f.col2)
		p.ellipse(f.x, f.y, ss, ss)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "peces",
	})
}

new p5(sketch)
