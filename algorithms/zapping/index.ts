import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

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
	col1: Rgb
	col2: Rgb
	amp: number
	xs: number[]
	ys: number[]
	angles: number[]
	remove: boolean
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let fishes: Fish[] = []
	let det = 0
	let des = 0
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for the per-vertex colors along each fish
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	// Fishes swim along the noise field and leave their trails on the canvas
	p.draw = (): void => {
		if (rgbColors.length === 0) return
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.push()
		// Keep the Processing origin at the top-left
		p.translate(-p.width / 2, -p.height / 2)

		// The original only spawned on clicks; this is its commented-out automatic spawn
		fishes.push(
			createFish(
				p.random(p.width),
				p.random(p.height),
				p.random(80, 240) * unit,
			),
		)

		p.noiseDetail(2, 0.5)
		for (let i = 0; i < fishes.length; i++) {
			const f = fishes[i]
			update(f)
			show(f)
			// Like the Processing list removal, the next fish is skipped this frame
			if (f.remove) fishes.splice(i, 1)
		}
		p.pop()
	}

	p.mousePressed = (): void => {
		if (rgbColors.length === 0) return
		fishes.push(createFish(p.mouseX, p.mouseY, p.random(20, 120) * unit))
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Processing's default background
		p.background(204)
		// The Processing sketch ran full screen; sizes are in units of a 960 px canvas
		unit = p.min(p.width, p.height) / 960
		des = p.random(1000)
		det = p.random(0.004)
		fishes = []
	}

	const field = (x: number, y: number): number =>
		p.noise(des + (x / unit) * det, des + (y / unit) * det) * p.TAU

	const createFish = (x: number, y: number, s: number): Fish => {
		const vel = s * p.random(0.01, 0.04)
		const timeLife = p.random(4, 8)
		const c1 = p.random(rgbColors.length)
		const c2 = p.random(rgbColors.length)
		const vc1 = p.random(10) * p.random(1)
		const vc2 = p.random(10) * p.random(1)
		return {
			x,
			y,
			s,
			vel,
			time: 0,
			timeLife,
			c1,
			c2,
			vc1,
			vc2,
			col1: getColor(c1),
			col2: getColor(c2),
			amp: 0,
			xs: [],
			ys: [],
			angles: [],
			remove: false,
		}
	}

	const update = (f: Fish): void => {
		const dir = field(f.x, f.y)
		f.time += 1 / 60

		f.c1 += f.vc1
		f.c2 += f.vc2
		f.col1 = getColor(f.c1)
		f.col2 = getColor(f.c2)

		const pt = p.pow(p.map(f.time, 0, f.timeLife, 0, 1), 1.2)
		if (pt < 0.2) f.amp = p.map(pt, 0, 0.2, 0, 1)
		else if (pt > 0.7) f.amp = p.map(pt, 0.7, 1, 1, 0)
		else f.amp = 1

		f.x += Math.cos(dir) * f.vel
		f.y += Math.sin(dir) * f.vel

		// The body follows the field backwards from the head
		f.xs = []
		f.ys = []
		f.angles = []
		let xx = f.x
		let yy = f.y
		const sv = 10 * unit
		const cs = f.s / sv
		for (let i = 0; i <= cs; i++) {
			const ang = field(xx, yy)
			f.angles.push(ang)
			f.xs.push(xx)
			f.ys.push(yy)
			xx += Math.cos(ang + p.PI) * sv * f.amp
			yy += Math.sin(ang + p.PI) * sv * f.amp
		}

		if (f.time > f.timeLife) f.remove = true
	}

	const show = (f: Fish): void => {
		const n = f.xs.length
		if (n <= 0) return
		const ss = f.s * 0.2 * f.amp
		p.noStroke()
		p.beginShape(p.TRIANGLE_STRIP)
		for (let i = 0; i < n; i++) {
			const ang = f.angles[i]
			const val = n > 1 ? p.map(i, n - 1, 0, 0, 1) : 1
			const a = p.pow(val, 0.7) * ss * 0.5
			p.fill(
				f.col1[0] + (f.col2[0] - f.col1[0]) * val,
				f.col1[1] + (f.col2[1] - f.col1[1]) * val,
				f.col1[2] + (f.col2[2] - f.col1[2]) * val,
			)
			p.vertex(
				f.xs[i] + Math.cos(ang + p.HALF_PI) * a,
				f.ys[i] + Math.sin(ang + p.HALF_PI) * a,
			)
			p.vertex(
				f.xs[i] + Math.cos(ang - p.HALF_PI) * a,
				f.ys[i] + Math.sin(ang - p.HALF_PI) * a,
			)
		}
		p.endShape()
		p.fill(...f.col2)
		p.ellipse(f.x, f.y, ss, ss)
	}

	// getColor of the original: lerp between neighboring palette colors
	const getColor = (value: number): Rgb => {
		const v = Math.abs(value) % rgbColors.length
		const c1 = rgbColors[Math.floor(v)]
		const c2 = rgbColors[Math.floor(v + 1) % rgbColors.length]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "zapping",
	})
}

new p5(sketch)
