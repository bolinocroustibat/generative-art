import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Ball = { x: number; y: number; s: number }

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

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		p.background(0)
		p.push()
		// Processing's default perspective camera: the z = 0 plane maps to the canvas pixels
		const fov = p.PI / 3
		const eyeZ = p.height / 2 / p.tan(fov / 2)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		p.perspective(fov, p.width / p.height, eyeZ / 10, eyeZ * 10)
		p.translate(-p.width / 2, -p.height / 2, 0)
		p.lights()

		// The original was 640 x 640
		const unit = p.min(p.width, p.height) / 640
		p.stroke(0)
		p.strokeWeight(unit)

		const balls: Ball[] = []
		for (let i = 0; i < 100; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.min(p.width, p.height) * p.random(0.1, 0.3)
			const add = balls.every((b) => p.dist(x, y, b.x, b.y) >= (s + b.s) * 0.5)
			if (add) {
				balls.push({ x, y, s })
				p.fill(rcol())
				p.push()
				p.translate(x, y)
				// Processing strokes the sphere mesh in black; p5 only strokes up to 24 segments
				p.sphere(s * 0.5, 24, 24)
				p.pop()
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "plasma",
	})
}

new p5(sketch)
