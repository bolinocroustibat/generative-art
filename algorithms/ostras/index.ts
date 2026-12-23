import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

// The Processing sketch was 960 px square
const BASE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let post: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL so each vertex keeps its own fill, like Processing's P2D renderer
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		post = createProcessingFilter(p, postSource)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (v: number): p5.Color => getInterpolatedColor(p, colors, v)

	const generate = (): void => {
		p.randomSeed(seed)
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.background(0)

		const unit = p.min(p.width, p.height) / BASE
		const W = p.width / unit
		const H = p.height / unit

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)

		// Circles packed without overlap
		const points: p5.Vector[] = []
		const tries = p.round((10000 * W * H) / (BASE * BASE))
		for (let i = 0; i < tries; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = BASE * p.random(0.8)
			let add = true
			for (const ant of points) {
				if (p.dist(x, y, ant.x, ant.y) < (s + ant.z) * 0.5) {
					add = false
					break
				}
			}
			if (add) points.push(p.createVector(x, y, s))
		}

		// Each circle is a fan of triangles with interpolated vertex colors
		p.noStroke()
		for (const pt of points) {
			const r = pt.z * 0.5
			const sub = p.max(4, p.floor(p.PI * r * 0.5))
			const da = p.TAU / sub
			const des = p.random(p.TAU)
			const ic1 = p.random(colors.length)
			const ic2 = p.random(colors.length)
			const dc1 = p.random(colors.length) * p.random(0.4, 1)
			const dc2 = p.random(colors.length) * p.random(0.4, 1)
			p.beginShape(p.TRIANGLES)
			for (let j = 0; j < sub; j++) {
				const ang = j * da
				const rr = r * p.pow(p.map(p.cos(des + ang), -1, 1, 0, 1), 0.3)
				p.fill(getColor(ic1 + j * dc1))
				p.vertex(pt.x + p.cos(ang) * rr, pt.y + p.sin(ang) * rr)
				p.fill(getColor(ic1 + (j + 1) * dc1))
				p.vertex(pt.x + p.cos(ang + da) * rr, pt.y + p.sin(ang + da) * rr)
				p.fill(getColor(ic2 + j * dc2))
				p.vertex(pt.x, pt.y)
			}
			p.endShape()
		}
		p.pop()

		applyProcessingFilter(p, post)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ostras",
	})
}

new p5(sketch)
