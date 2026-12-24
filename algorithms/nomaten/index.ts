import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	createNoiseShadowShader,
	gradientRing,
	withAlpha,
} from "../../helpers/noiseShadow.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[]
	let noiseShader: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		noiseShader = createNoiseShadowShader(p)

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[Math.floor(p.random(colors.length))]

	// Rays: one segment in four of a ring, transparent at diameter s1, opaque at diameter s2
	const circle = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		let res = Math.trunc(p.TAU * Math.max(r1, r2) * p.PI * 0.004)
		res = Math.trunc(res / 4) * 4
		const angle = p.random(p.TAU)
		gradientRing(
			p,
			x,
			y,
			r1,
			r2,
			withAlpha(p, col, 0),
			withAlpha(p, col, 255),
			{
				res,
				step: 4,
				angle,
			},
		)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.blendMode(p.BLEND)
		p.background(0)
		p.blendMode(p.ADD)

		p.push()
		p.scale(p.min(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)

		const grid = 60
		p.random(100)
		p.noStroke()
		for (let i = 0; i < 3; i++) {
			let x = p.random(grid, SPACE)
			let y = p.random(grid, SPACE)
			x = p.lerp(x, SPACE * 0.5, p.random(0.5))
			y = p.lerp(y, SPACE * 0.5, p.random(0.5))
			x -= x % grid
			y -= y % grid
			const s = Math.trunc(p.random(3, p.random(20, 40))) * grid
			noiseShader.setUniform("displace", p.random(100))
			p.shader(noiseShader)
			circle(x, y, s * 0.1, SPACE * 3, p.color(rcol()))
		}
		p.resetShader()
		p.pop()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nomaten",
	})
}

new p5(sketch)
