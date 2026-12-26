import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	createNoiseShadowShader,
	gradientRing,
	withAlpha,
} from "../../helpers/noiseShadow.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas
const SPACE = 960

// Rays repeat every this many segments of their ring (one segment drawn in four)
const STEP = 4
// Ray periods each ring turns by in one loop; the rings alternate direction
const PERIODS_PER_LOOP = 3

type Ring = {
	x: number
	y: number
	r1: number
	r2: number
	displace: number
	inner: p5.Color
	outer: p5.Color
	res: number
	angle: number
}

// Moving version of nomaten: the three additive ray rings turn in alternating directions, each
// by three ray periods per loop, so they cross over each other. Loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[]
	let noiseShader: p5.Shader
	let rings: Ring[] = []
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		noiseShader = createNoiseShadowShader(p)

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[Math.floor(p.random(colors.length))]

	// Rays: one segment in four of a ring, transparent at diameter s1, opaque at diameter s2
	const ring = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		displace: number,
	): Ring => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		let res = Math.trunc(p.TAU * Math.max(r1, r2) * p.PI * 0.004)
		res = Math.trunc(res / 4) * 4
		const angle = p.random(p.TAU)
		return {
			x,
			y,
			r1,
			r2,
			displace,
			inner: withAlpha(p, col, 0),
			outer: withAlpha(p, col, 255),
			res,
			angle,
		}
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		rings = []

		const grid = 60
		p.random(100)
		for (let i = 0; i < 3; i++) {
			let x = p.random(grid, SPACE)
			let y = p.random(grid, SPACE)
			x = p.lerp(x, SPACE * 0.5, p.random(0.5))
			y = p.lerp(y, SPACE * 0.5, p.random(0.5))
			x -= x % grid
			y -= y % grid
			const s = Math.trunc(p.random(3, p.random(20, 40))) * grid
			const displace = p.random(100)
			rings.push(ring(x, y, s * 0.1, SPACE * 3, p.color(rcol()), displace))
		}
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)

		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.blendMode(p.BLEND)
		p.background(0)
		p.blendMode(p.ADD)

		p.push()
		p.scale(p.min(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		p.noStroke()
		rings.forEach((r, i) => {
			const period = (p.TAU * STEP) / r.res
			const direction = i % 2 === 0 ? 1 : -1
			const spin = (direction * PERIODS_PER_LOOP * period * phase) / p.TAU
			noiseShader.setUniform("displace", r.displace)
			p.shader(noiseShader)
			gradientRing(p, r.x, r.y, r.r1, r.r2, r.inner, r.outer, {
				res: r.res,
				step: STEP,
				angle: r.angle + spin,
			})
		})
		p.resetShader()
		p.pop()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "nomaten/nomaten_motion",
	})
}

new p5(sketch)
