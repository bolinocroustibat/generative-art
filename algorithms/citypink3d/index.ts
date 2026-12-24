import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import fragSource from "./frag.frag?raw"

// Processing sketch was 800 x 800
const BASE = 800

// A pink city: a noise terrain of quads and hundreds of ribbed towers, seen from a random
// angle over a diagonal striped backdrop, crossed by faint planes, through a soft blur,
// scanline and vignette pass.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let vintage: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		vintage = createProcessingFilter(p, fragSource)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const fillAlpha = (hex: string, alpha: number): void => {
		const c = p.color(hex)
		p.fill(p.red(c), p.green(c), p.blue(c), alpha)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(p.floor(p.random(999999)))
		const unit = p.min(p.width / BASE, p.height / BASE)
		const width = p.width / unit
		const height = p.height / unit

		// Processing's default camera: 60 degree field of view, eye at (height / 2) / tan(30 degrees)
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.perspective(p.PI / 3, p.width / p.height, eyeZ / 10, eyeZ * 10)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		p.resetMatrix()
		p.clear()
		p.background(rcol())
		p.scale(unit)
		// Back to Processing's top-left origin
		p.translate(-width / 2, -height / 2)

		// Diagonal stripes drawn flat, then the depth buffer is cleared (hint(DISABLE_DEPTH_TEST))
		const sss = p.floor(p.random(20, 80))
		p.stroke(255, 240)
		p.strokeWeight(sss * p.random(0.2, 0.6))
		for (let i = p.floor(-p.random(sss)); i < width + height; i += sss) {
			p.line(i, -sss, -sss, i)
		}
		p.strokeWeight(1)
		const gl = p.drawingContext as WebGLRenderingContext
		gl.clear(gl.DEPTH_BUFFER_BIT)

		p.push()
		p.translate(width / 2, height / 2, p.random(-4000, 200) * p.random(1))
		p.rotateX(-p.PI * p.random(0, 0.5))
		p.rotateY(p.PI * p.random(0, 1))
		{
			p.stroke(0, 30)
			const cc = 300
			const det = 0.002
			const sep = 20
			const h = 1000
			p.fill(rcol())
			const ground = (i: number, j: number): void => {
				const x = i * sep
				const z = j * sep
				p.vertex(x, p.noise(x * det, z * det) * h, z)
			}
			p.beginShape(p.QUADS)
			for (let j = -cc / 2; j < cc / 2; j++) {
				for (let i = -cc / 2; i < cc / 2; i++) {
					ground(i, j)
					ground(i + 1, j)
					ground(i + 1, j + 1)
					ground(i, j + 1)
				}
			}
			p.endShape()
		}

		// Towers: stacked rings of quads, every other ring pinched in
		const ccc = p.floor(p.random(600, 2000))
		for (let cc = 0; cc < ccc; cc++) {
			p.push()
			const xx = p.random(-2000, 2000)
			const yy = p.random(-2000, 2000)
			p.translate(xx, 500, yy)
			p.fill(rcol())
			let anc = p.random(100)
			const h = p.random(200, 1000) * p.random(0.5, 1)
			const ch = p.floor(p.random(60))
			const sub = p.floor(p.random(3, 10))
			const da = p.TWO_PI / sub
			const mh = -h / ch
			const amp = p.random(0.1, 1)
			anc /= 2
			p.beginShape(p.QUADS)
			for (let j = 0; j < ch; j++) {
				const a = anc - anc * amp * (j % 2)
				for (let i = 0; i < sub; i++) {
					p.vertex(p.cos(da * i) * a, mh * j, p.sin(da * i) * a)
					p.vertex(p.cos(da * (i + 1)) * a, mh * j, p.sin(da * (i + 1)) * a)
					p.vertex(
						p.cos(da * (i + 1)) * a,
						mh * (j + 1),
						p.sin(da * (i + 1)) * a,
					)
					p.vertex(p.cos(da * i) * a, mh * (j + 1), p.sin(da * i) * a)
				}
			}
			p.endShape()
			p.pop()
		}
		p.pop()

		// Faint planes spinning around the top-left corner
		{
			const w = 2000
			const h = 2000
			for (let i = 0; i < 20; i++) {
				p.push()
				p.rotateX(p.random(p.TWO_PI))
				p.rotateY(p.random(p.TWO_PI))
				p.rotateZ(p.random(p.TWO_PI))
				p.noStroke()
				fillAlpha(rcol(), p.random(20))
				p.beginShape()
				p.vertex(-w, -h)
				p.vertex(-w, h)
				p.vertex(w, h)
				p.vertex(w, -h)
				p.endShape(p.CLOSE)
				p.pop()
			}
		}

		applyProcessingFilter(p, vintage, {
			iResolution: [p.width, p.height],
			iGlobalTime: p.millis() / 1000,
		})
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "citypink3d",
	})
}

new p5(sketch)
