import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import noiseFragment from "./noise.frag?raw"
import noiseVertex from "./noise.vert?raw"

// Drawn in a 960-wide space, scaled to the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let noiseShader: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL to run the grain shader on the shadows
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		noiseShader = p.createShader(noiseVertex, noiseFragment)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const withAlpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		noiseShader.setUniform("displace", 543)
		p.background(rcol())
		p.push()
		const u = p.width / SPACE
		p.scale(u)
		p.translate(-SPACE / 2, -p.height / u / 2)
		const w = SPACE
		const h = p.height / u
		p.noStroke()

		for (let i = 0; i < 90; i++) {
			const dd = 16
			const ss = (16 * p.floor(p.random(1, p.random(5, 14)))) / 1.3
			const ix = p.floor(p.random(-1, w / dd) + 1)
			const iy = p.floor(p.random(-1, h / dd) + 1)
			let xx = ix * dd * p.sqrt(3)
			if ((iy + 1) % 2 === 0) xx += p.sqrt(3) * dd
			else xx += (dd * p.sqrt(3)) / 2
			const yy = (dd * 3.0 * iy) / 2

			p.shader(noiseShader)
			for (let k = 0; k < 4; k++) hexShadow(xx, yy, ss * 4)
			p.resetShader()
			hex(xx, yy, ss * 4)
			p.fill(rcol())
			if (p.random(1) < 0.9) hex(xx, yy, ss)
		}
		p.pop()
	}

	const hex = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const da = p.TWO_PI / 3
		const dd = da * p.floor(p.random(0, 2))
		for (let i = 0; i < 3; i++) {
			const col = rcol()
			p.beginShape()
			p.fill(p.lerpColor(col, p.color(255), p.random(0.14)))
			p.vertex(x, y)
			p.fill(col)
			p.vertex(
				x + p.cos(da * (i - 0.5) + dd) * r,
				y + p.sin(da * (i - 0.5) + dd) * r,
			)
			p.vertex(x + p.cos(da * i + dd) * r, y + p.sin(da * i + dd) * r)
			p.vertex(
				x + p.cos(da * (i + 0.5) + dd) * r,
				y + p.sin(da * (i + 0.5) + dd) * r,
			)
			p.endShape(p.CLOSE)
		}
	}

	const hexShadow = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const da = p.TWO_PI / 6
		const a1 = da * p.floor(p.random(0, 7))
		const a2 = a1 + da
		const col = rcol()
		p.noStroke()
		p.beginShape()
		p.fill(p.lerpColor(col, p.color(255), p.random(0.14)))
		p.vertex(x, y)
		p.fill(withAlpha(col, p.random(120, 220)))
		p.vertex(x + p.cos(a1) * r, y + p.sin(a1) * r)
		p.vertex(x + p.cos(a2) * r, y + p.sin(a2) * r)
		p.fill(withAlpha(col, 0))
		const dx = p.cos(a1) * r * 6
		const dy = p.sin(a1) * r * 6
		p.vertex(x + p.cos(a2) * r + dx, y + p.sin(a2) * r + dy)
		p.vertex(x + p.cos(a1) * r + dx, y + p.sin(a1) * r + dy)
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "hexagonal",
	})
}

new p5(sketch)
