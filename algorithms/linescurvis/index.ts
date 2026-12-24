import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space centered on the origin, scaled to the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.background(255)
		p.push()
		p.scale(p.min(p.width, p.height) / SPACE)

		p.noStroke()
		for (let i = 0; i < 1000; i++) {
			const s = p.random(2, 3) * 0.6
			const c = p.color(rcol())
			c.setAlpha(p.random(40))
			p.fill(c)
			p.circle(
				p.random(-SPACE / 2, SPACE / 2),
				p.random(-SPACE / 2, SPACE / 2),
				s,
			)
		}

		for (let k = 0; k < 80; k++) {
			let ax = SPACE * p.random(-0.6, 0.6)
			let ay = SPACE * p.random(-0.6, 0.6)
			const maxSize = p.random(20, 70)
			for (let i = 0; i < 40; i++) {
				const ang = p.random(p.TWO_PI)
				const dis = p.random(maxSize) * p.random(0.4, 1)
				const x = ax + Math.cos(ang) * dis
				const y = ay + Math.sin(ang) * dis
				vline(ax, ay, x, y, 3, p.random(20, 200), 1)
				ax = x
				ay = y
			}
		}

		for (let k = 0; k < 80; k++) {
			let ax = SPACE * p.random(-0.6, 0.6)
			let ay = SPACE * p.random(-0.6, 0.6)
			const maxSize = p.random(120, 300)
			for (let i = 0; i < 20; i++) {
				const ang = p.random(p.TWO_PI)
				const dis = p.random(maxSize) * p.random(0.4, 1)
				const x = ax + Math.cos(ang) * dis
				const y = ay + Math.sin(ang) * dis
				vline(ax, ay, x, y, 120, p.random(200, 300), 0)
				ax = x
				ay = y
			}
		}
		p.pop()
		gl.enable(gl.DEPTH_TEST)
	}

	// A ribbon that swells in the middle; power 0 picks a random swell curve
	const vline = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		ampMax: number,
		alphaMax: number,
		power: number,
	): void => {
		const dis = p.dist(x1, y1, x2, y2)
		const ang = Math.atan2(y2 - y1, x2 - x1)
		const cc = p.floor(dis * 2)
		if (cc < 1) return
		const ic = p.random(colors.length)
		const dc = p.random(0.01)
		const a = p.random(1, ampMax) * p.random(0.2, 1) * p.random(0.2, 1)
		const pwr = power > 0 ? power : p.random(0.5, 2)
		const nx = Math.cos(ang - p.HALF_PI)
		const ny = Math.sin(ang - p.HALF_PI)
		p.noStroke()
		p.beginShape(p.QUAD_STRIP)
		for (let i = 0; i <= cc; i++) {
			const v = i / cc
			const x = p.lerp(x1, x2, v)
			const y = p.lerp(y1, y2, v)
			// Small ripple displacement
			const px = x + Math.abs(Math.cos(y * 0.2)) * 0.5
			const py = y + Math.abs(Math.sin(x * 0.2)) * 0.5
			const pz = Math.abs(Math.cos(x * 0.02) * Math.sin(y * 0.02) * 16)
			const amp = 0.1 + Math.sin(v * Math.PI) ** pwr * 0.9
			const c = getInterpolatedColor(p, colors, ic + dc * i)
			c.setAlpha(alphaMax * amp)
			p.fill(c)
			p.vertex(px + nx * amp * a, py + ny * amp * a, pz * amp)
			p.vertex(px - nx * amp * a, py - ny * amp * a, pz * amp)
		}
		p.endShape()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "linescurvis",
	})
}

new p5(sketch)
