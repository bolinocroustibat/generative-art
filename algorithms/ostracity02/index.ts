import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { Mesh, type Rgb, rotationXYZ } from "./mesh.ts"
import postSource from "./post.frag?raw"

// The Processing sketch was 960 px square
const BASE = 960

type Circle = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let post: p5.Shader
	let mesh: Mesh

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		post = createProcessingFilter(p, postSource)
		mesh = new Mesh(p.drawingContext as WebGL2RenderingContext)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		const unit = p.min(p.width, p.height) / BASE
		const W = p.width / unit
		const H = p.height / unit
		mesh.width = W
		mesh.height = H
		mesh.clearDepth()
		const ax = p.random(-0.8, 0.8)
		const ay = p.random(-0.8, 0.8)
		const az = p.random(-0.8, 0.8)
		mesh.rotation = rotationXYZ(ax, ay, az)

		// Circles packed without overlap over twice the canvas
		const points: Circle[] = []
		const tries = p.round((100000 * W * H) / (BASE * BASE))
		for (let i = 0; i < tries; i++) {
			const x = p.random(-W, W)
			const y = p.random(-H, H)
			const s = BASE * p.random(0.03, 0.8)
			let add = true
			for (const ant of points) {
				if (Math.hypot(x - ant.x, y - ant.y) < (s + ant.s) * 0.5) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y, s })
		}

		// Each circle rises into a cone of colored quads, pinched along one axis
		const div = 22
		for (const pt of points) {
			const h = pt.s
			const r = pt.s * 0.5
			const sub = p.max(4, p.floor(p.PI * r * 0.5))
			const da = p.TAU / sub
			// Unused draws kept so the random sequence matches the original
			p.random(p.TAU)
			p.random(rgbColors.length)
			p.random(rgbColors.length)
			p.random(1, 4)
			p.random(1, 4)
			for (let k = 0; k < div; k++) {
				const amp1 = 1 - k / div
				const amp2 = 1 - (k + 1) / div
				const h1 = (k / div) * h
				const h2 = ((k + 1) / div) * h
				for (let j = 0; j < sub; j++) {
					const ang = j * da
					const ca = Math.cos(ang)
					const sa = Math.sin(ang)
					const cb = Math.cos(ang + da)
					const sb = Math.sin(ang + da)
					const r1 = r * amp1 * Math.abs((j / sub) * 2 - 1)
					const r2 = r * amp2 * Math.abs(((j + 1) / sub) * 2 - 1)
					mesh.quad(
						pt.x + ca * r1,
						pt.y + sa * r1,
						h1,
						pt.x + cb * r1,
						pt.y + sb * r1,
						h1,
						pt.x + cb * r2,
						pt.y + sb * r2,
						h2,
						pt.x + ca * r2,
						pt.y + sa * r2,
						h2,
						rcol(),
					)
				}
			}
		}
		mesh.flush()

		applyProcessingFilter(p, post)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ostracity02",
	})
}

new p5(sketch)
