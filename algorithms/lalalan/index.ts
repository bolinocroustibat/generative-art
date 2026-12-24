import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import noiseTexture from "./noiseTexture.frag?raw"

// Drawn in a space 960 units across its shorter side, scaled to the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let noiseShader: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		// Fills get a grain that darkens red and fades alpha per pixel
		noiseShader = p.baseColorShader().modify({
			uniforms: { "float displace": 0 },
			"vec4 getFinalColor": noiseTexture,
		})
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const withAlpha = (c: p5.Color, alpha: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), alpha)

	const setDisplace = (value: number): void => {
		noiseShader.setUniform("displace", value)
	}

	const gradient = (
		x: number,
		y: number,
		w: number,
		h: number,
		c1: p5.Color,
		a1: number,
		c2: p5.Color,
		a2: number,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		p.beginShape(p.QUADS)
		p.fill(withAlpha(c1, a1))
		p.vertex(x - mw, y - mh)
		p.vertex(x + mw, y - mh)
		p.fill(withAlpha(c2, a2))
		p.vertex(x + mw, y + mh)
		p.vertex(x - mw, y + mh)
		p.endShape()
	}

	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = p.floor(p.max(2, p.PI * (p.max(s1, s2) * 0.1) ** 2))
		const inner = withAlpha(col, alp1)
		const outer = withAlpha(col, alp2)
		p.beginShape(p.QUADS)
		for (let i = 0; i < cc; i++) {
			const ang1 = p.map(i, 0, cc, a1, a2)
			const ang2 = p.map(i + 1, 0, cc, a1, a2)
			p.fill(inner)
			p.vertex(x + p.cos(ang1) * r1, y + p.sin(ang1) * r1)
			p.vertex(x + p.cos(ang2) * r1, y + p.sin(ang2) * r1)
			p.fill(outer)
			p.vertex(x + p.cos(ang2) * r2, y + p.sin(ang2) * r2)
			p.vertex(x + p.cos(ang1) * r2, y + p.sin(ang1) * r2)
		}
		p.endShape()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const k = p.min(p.width, p.height) / SPACE
		const W = p.width / k
		const H = p.height / k

		p.background(255)
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.push()
		// Top-left origin
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(k)
		p.rectMode(p.CENTER)
		p.shader(noiseShader)
		p.noStroke()

		for (let j = 0; j < H; j += 20) {
			for (let i = 0; i < W; i += 20) {
				setDisplace(p.random(100))
				p.push()
				p.translate(i, j)
				if (p.random(1) < 0.06) {
					p.fill(withAlpha(rcol(), p.random(200) * p.random(1)))
					setDisplace(p.random(100))
					p.rect(0, 0, 180, 180)
					setDisplace(p.random(100))
					gradient(0, 0, 180, 180, rcol(), p.random(40), rcol(), p.random(40))
					p.fill(withAlpha(rcol(), p.random(200) * p.random(1)))
					p.rect(0, 0, 20, 20)
				}
				if (p.random(1) < 0.2) {
					p.fill(rcol())
					const ss = p.random(1) < 0.5 ? 10 : 5
					p.rect(0, 0, ss, ss)
				}
				p.fill(0, 12)
				p.rect(0, 0, 4, 4)
				p.rect(0, 0, 2, 2)
				p.pop()
			}
		}

		p.strokeWeight(1)
		for (let i = 0; i < 1000; i++) {
			let x = p.random(W)
			let y = p.random(H)
			const w = 10 * p.floor(p.random(1, 9))
			const h = 10 * p.floor(p.random(1, 9))
			x -= x % 20
			y -= y % 20
			p.stroke(rcol())
			if (p.random(1) < 0.5) p.line(x - w, y, x + w, y)
			else p.line(x, y - h, x, y + h)
		}

		const det = p.random(0.01, 0.02) * 0.1
		const des = p.random(1000)
		for (let i = 0; i < 40; i++) {
			let x = p.random(W)
			let y = p.random(H)
			p.random(0.01, 0.1)
			let s = p.noise(des + x * det, des + y * det) * SPACE * 0.02
			if (p.random(1) < 0.8) s *= 6
			x -= x % 20
			y -= y % 20
			p.noStroke()
			const cc = p.floor(p.random(-5, 3))
			for (let j = 0; j < cc; j++) {
				const a1 = p.random(p.TAU)
				const a2 = a1 + p.random(p.PI * 0.2)
				p.fill(withAlpha(rcol(), 200))
				p.arc(x, y, s * 5, s * 5, a1, a2)
				arc2(x, y, s, s * 5, a1, a2, rcol(), 250, 0)
			}
			arc2(x, y, s, s * 1.2, 0, p.TAU, p.color(0), 10, 0)
			p.fill(rcol())
			p.ellipse(x, y, s, s)
			p.fill(rcol())
			p.ellipse(x, y, s * 0.5, s * 0.5)
			p.fill(255)
			p.ellipse(x, y, s * 0.1, s * 0.1)
		}

		p.resetShader()
		p.pop()
		gl.enable(gl.DEPTH_TEST)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lalalan",
	})
}

new p5(sketch)
