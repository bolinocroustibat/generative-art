import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	// The Processing sketch was 960 x 960
	let unit = 1
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// Circles are triangle fans with per-vertex colors: WebGL draws them
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		unit = p.min(p.width, p.height) / 960

		// The original picked the background before seeding
		p.randomSeed(seed ^ 0x2f1d)
		const back = getRandomColor(p, colors)

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(back)

		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.push()
		// Processing P2D origin is the top-left corner
		p.translate(-p.width / 2, -p.height / 2)

		desAng = p.random(1000)
		detAng = p.random(0.004, 0.01) / unit
		desDes = p.random(1000)
		detDes = p.random(0.004, 0.01) / unit

		p.noiseDetail(2)

		p.stroke(255, 2)
		p.strokeWeight(unit)
		for (let i = 0; i < 100; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(1) * p.random(1)
			// The original set fills that circle() overrides with its own
			getRandomColor(p, colors)
			p.random(120, 255)
			circle(x, y, s)
			getRandomColor(p, colors)
			circle(x, y, s * 0.4)
		}
		p.pop()
	}

	const desform = (x: number, y: number): [number, number] => {
		const ang = p.noise(desAng + x * detAng, desAng + y * detAng) * p.TAU * 3
		const des = p.noise(desDes + x * detDes, desDes + y * detDes) * 80 * unit
		return [x + p.cos(ang) * des, y + p.sin(ang) * des]
	}

	const circle = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const cc = p.floor(p.max(8, r * p.PI))
		const da = p.TAU / cc
		const c1 = getRandomColor(p, colors)
		const c2 = getRandomColor(p, colors)
		c1.setAlpha(240)
		c2.setAlpha(240)
		const c = desform(x, y)
		let p2: [number, number] = [0, 0]
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i <= cc; i++) {
			const p1 = desform(x + p.cos(da * i) * r, y + p.sin(da * i) * r)
			if (i > 0) {
				p.fill(c1)
				p.vertex(p1[0], p1[1])
				p.vertex(p2[0], p2[1])
				p.fill(c2)
				p.vertex(c[0], c[1])
			}
			p2 = p1
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "peligths",
	})
}

new p5(sketch)
