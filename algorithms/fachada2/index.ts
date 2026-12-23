import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const ALGORITHM_NAME = "fachada2"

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

	p.draw = (): void => {}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		// The Processing sketch was 960 x 960: scale it to cover the canvas
		const size = p.max(p.width, p.height)
		const unit = size / 960

		// Processing's default ortho(): camera at (h / 2) / tan(PI / 6), near = z / 10, far = z * 10
		const eyeZ = (480 * unit) / p.tan(p.PI / 6)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		p.ortho(
			-p.width / 2,
			p.width / 2,
			-p.height / 2,
			p.height / 2,
			eyeZ / 10,
			eyeZ * 10,
		)

		const rotation = p.random(-2, 2)
		const cc = p.floor(p.random(5, 100))
		const ss = (960 * unit * 3) / cc
		const dd = ss * cc * 0.5
		const amp = p.random(0.38, 0.44)

		const facade = p.buildGeometry(() => {
			for (let j = 0; j < cc * 2; j++) {
				for (let i = 0; i < cc * 2; i++) {
					p.push()
					p.translate(ss * i - dd, ss * i - dd, j * ss * 0.5 - dd)
					box(ss, ss, ss * amp)
					p.pop()
				}
			}
		})

		p.push()
		p.translate(0, 0, -1000 * unit)
		p.rotateY(p.HALF_PI)
		p.rotateX(p.HALF_PI)
		p.rotateZ(p.PI * 0.25)
		p.rotateX(rotation)
		p.stroke(0)
		p.strokeWeight(1)
		p.model(facade)
		p.pop()
		p.freeGeometry(facade)
	}

	// Box whose six faces each take a random palette color
	const box = (w: number, h: number, d: number): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		const md = d * 0.5
		const faces: [number, number, number][][] = [
			[
				[-mw, -mh, -md],
				[mw, -mh, -md],
				[mw, mh, -md],
				[-mw, mh, -md],
			],
			[
				[-mw, -mh, md],
				[mw, -mh, md],
				[mw, mh, md],
				[-mw, mh, md],
			],
			[
				[-mw, -mh, -md],
				[mw, -mh, -md],
				[mw, -mh, md],
				[-mw, -mh, md],
			],
			[
				[-mw, mh, -md],
				[mw, mh, -md],
				[mw, mh, md],
				[-mw, mh, md],
			],
			[
				[-mw, -mh, -md],
				[-mw, mh, -md],
				[-mw, mh, md],
				[-mw, -mh, md],
			],
			[
				[mw, -mh, -md],
				[mw, mh, -md],
				[mw, mh, md],
				[mw, -mh, md],
			],
		]
		for (const face of faces) {
			p.fill(getRandomColor(p, colors))
			p.beginShape()
			for (const [x, y, z] of face) p.vertex(x, y, z)
			p.endShape(p.CLOSE)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: ALGORITHM_NAME,
	})
}

new p5(sketch)
