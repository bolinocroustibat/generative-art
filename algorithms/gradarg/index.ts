import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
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
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(2)
		post = createProcessingFilter(p, postSource)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Processing's default P3D camera: the z = 0 plane maps one to one onto the canvas
		const fov = p.PI / 3
		const eyeZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, eyeZ / 10, eyeZ * 10)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)

		const unit = p.min(p.width, p.height) / BASE
		const W = p.width / unit
		const H = p.height / unit

		p.background(rcol())

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)

		// Circles packed without overlap, smaller in each pass
		const points: p5.Vector[] = []
		const det = p.random(0.004)
		const des = p.random(10000)
		const tries = p.round((300 * W * H) / (BASE * BASE))
		for (let k = 0; k < 20; k++) {
			for (let i = 0; i < tries; i++) {
				const x = p.random(W)
				const y = p.random(H)
				const a = p.map(k, 0, 20, 0.1, 0.02)
				const s = p.noise(des + x * det, des + y * det) * a * BASE
				let add = true
				for (const q of points) {
					if (p.dist(x, y, q.x, q.y) < (q.z + s) * 0.5) {
						add = false
						break
					}
				}
				if (add) points.push(p.createVector(x, y, s))
			}
		}

		// Each disc is tilted a little in 3D
		const mr = 0.4
		p.stroke(0)
		p.strokeWeight(1)
		for (const q of points) {
			p.fill(rcol())
			p.push()
			p.translate(q.x, q.y)
			p.rotateX(p.random(-mr, mr))
			p.rotateY(p.random(-mr, mr))
			p.rotateZ(p.random(-mr, mr))
			p.ellipse(0, 0, q.z, q.z)
			p.pop()
		}
		p.pop()

		applyProcessingFilter(p, post)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gradarg",
	})
}

new p5(sketch)
