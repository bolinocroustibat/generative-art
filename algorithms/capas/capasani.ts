import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./capasani.frag?raw"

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
	col1: p5.Color
	col2: p5.Color
	points: { x: number; y: number; ang: number }[]
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let layer: p5.Graphics | null = null
	let post: p5.Shader
	let des = 0
	let det = 0
	// The Processing sketch was 960 x 960
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		const span = p.min(p.width, p.height)
		unit = span / 960

		// The original drew the fish field offsets before seeding
		p.randomSeed(seed ^ 0x5bd1)
		des = p.random(1000)
		det = p.random(0.004) / unit

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(10)

		const cc = p.floor(p.max(1, p.random(50) * p.random(1)))
		const ss = span / cc
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)

		// 80 fish on a 960 x 960 canvas, same density on any aspect ratio
		const fishCount = p.round((80 * p.width * p.height) / (span * span))
		drawFishes(fishCount)

		p.randomSeed(seed)
		p.noStroke()
		p.fill(0, 20)
		p.rect(0, 0, p.width, p.height)

		p.stroke(255, 3)
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cols; i++) {
				const s = ss * p.floor(p.random(1, 2))
				ring(ss * i, ss * j, s * 2, s * 0.8, getRandomColor(p, colors), 120, 0)
			}
		}

		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cols; i++) {
				const s = ss * p.floor(p.random(1, 2))
				p.fill(getRandomColor(p, colors))
				p.ellipse(ss * i, ss * j, s * 0.08, s * 0.08)
			}
		}

		applyProcessingFilter(p, post)
	}

	const getColor = (v: number): p5.Color => getInterpolatedColor(p, colors, v)

	const newFish = (x: number, y: number, s: number): Fish => {
		const vel = s * p.random(0.01, 0.04)
		const timeLife = p.random(4, 8)
		const c1 = p.random(colors.length)
		const c2 = p.random(colors.length)
		const vc1 = p.random(1) * p.random(1)
		const vc2 = p.random(1) * p.random(1)
		const black = p.color(0)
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
			amp: 0,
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
		f.col1 = getColor(f.c1)
		f.col2 = getColor(f.c2)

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
	}

	// Fish bodies need per-vertex colors: they go on a WebGL layer
	const drawFishes = (count: number): void => {
		if (!layer || layer.width !== p.width || layer.height !== p.height) {
			layer?.remove()
			layer = p.createGraphics(p.width, p.height, p.WEBGL)
			layer.pixelDensity(2)
		}
		const g = layer
		g.clear()
		const gl = g.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		g.push()
		g.translate(-p.width / 2, -p.height / 2)
		g.noStroke()
		for (let i = 0; i < count; i++) {
			const f = newFish(
				p.random(p.width),
				p.random(p.height),
				p.random(200) * unit,
			)
			f.time = p.random(f.timeLife)
			updateFish(f)
			showFish(g, f)
		}
		g.pop()
		p.image(g, 0, 0, p.width, p.height)
	}

	const showFish = (g: p5.Graphics, f: Fish): void => {
		const n = f.points.length
		if (n <= 0) return
		const ss = f.s * 0.2 * f.amp
		g.beginShape(p.TRIANGLE_STRIP)
		for (let i = 0; i < n; i++) {
			const pt = f.points[i]
			const val = n > 1 ? p.map(i, n - 1, 0, 0, 1) : 1
			const a = val ** 0.7 * ss * 0.5
			g.fill(p.lerpColor(f.col1, f.col2, val))
			g.vertex(
				pt.x + p.cos(pt.ang + p.HALF_PI) * a,
				pt.y + p.sin(pt.ang + p.HALF_PI) * a,
			)
			g.vertex(
				pt.x + p.cos(pt.ang - p.HALF_PI) * a,
				pt.y + p.sin(pt.ang - p.HALF_PI) * a,
			)
		}
		g.endShape()
		// The head keeps the last fill of the body outline
		g.fill(f.col2)
		g.ellipse(f.x, f.y, ss, ss)
	}

	const rgba = (col: p5.Color, alpha: number): string => {
		return `rgba(${p.red(col)},${p.green(col)},${p.blue(col)},${alpha / 255})`
	}

	// Annulus whose alpha goes from alp1 at diameter s1 to alp2 at diameter s2.
	// The faint stroke of the original's segments is kept on both rims.
	const ring = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r1 === r2) return
		const inner = p.min(r1, r2)
		const outer = p.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, Math.PI * 2)
		if (inner > 0) ctx.arc(x, y, inner, 0, Math.PI * 2, true)
		ctx.fill()
		ctx.restore()
		if (inner > 0) {
			p.push()
			p.noFill()
			p.ellipse(x, y, inner * 2, inner * 2)
			p.pop()
		}
		p.push()
		p.noFill()
		p.ellipse(x, y, outer * 2, outer * 2)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "capas/capasani",
	})
}

new p5(sketch)
