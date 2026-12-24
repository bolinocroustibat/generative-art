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

	// Smooth blend along the palette
	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[Math.floor(v) % colors.length])
		const c2 = p.color(colors[Math.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 0.6)
	}

	// A ring fading from alp at diameter s1 to transparent at diameter s2
	const circle = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		alp: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const res = Math.trunc(p.TAU * Math.max(r1, r2) * p.PI * 0.1)
		gradientRing(
			p,
			x,
			y,
			r1,
			r2,
			withAlpha(p, col, alp),
			withAlpha(p, col, 0),
			{
				res,
			},
		)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.background(0)

		p.push()
		p.scale(p.min(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)

		const grid = 30
		p.random(100)
		p.noStroke()
		for (let i = 0; i < 280; i++) {
			let x = p.random(grid, SPACE)
			let y = p.random(grid, SPACE)
			x -= x % grid
			y -= y % grid
			const s = Math.trunc(p.random(3, p.random(4, 9))) * grid * 0.125
			const alp = p.random(50) * p.random(1)

			const ic = p.random(colors.length)
			const dc = p.random(colors.length) * p.random(1)

			const sub = Math.trunc(p.random(1, 10))
			for (let k = 1; k <= sub; k++) {
				const col = getColor(ic + dc * k)
				noiseShader.setUniform("displace", p.random(100))
				p.shader(noiseShader)
				circle(x, y, s * k, s * k * 2, col, alp)
				circle(x, y, s * k, s * (k - 1), col, alp)
			}
		}
		p.resetShader()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nomames",
	})
}

new p5(sketch)
