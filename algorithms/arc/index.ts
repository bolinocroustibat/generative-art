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

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		// The original picks the background before seeding the generator
		const back = getRandomColor(p, colors)

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(back)
		p.push()
		p.noLights()

		// Processing's default camera: eye at (height / 2) / tan(PI / 6) on the z axis
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)

		p.ambientLight(120, 120, 60)
		p.directionalLight(2, 60, 128, 0, -1, 1)
		p.directionalLight(200, 60, 128, 0, 1, 0)
		p.directionalLight(40, 60, 40, 1, 1, 0)
		p.specularColor(0, 0, 0)

		// Processing sketch was 960 px tall; the camera stays at its default distance
		const unit = p.height / 960
		const span = p.min(p.width, p.height)
		const fov = p.PI / p.random(1.4, 1.9)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 10, cameraZ * 10)

		p.translate(0, 0, 500 * unit)
		p.rotateX(p.random(-0.1, 0.1))
		p.rotateY(p.random(-0.1, 0.1))
		p.rotateZ(p.random(-0.1, 0.1))

		const c = p.floor(p.random(18, 45))
		const sc = p.random(4)
		const sw = (p.width * sc) / c
		const sh = (p.height * sc) / c
		p.stroke(0)
		p.strokeWeight(1)
		for (let i = 0; i < c; i++) {
			p.line(
				-p.width * sc * 0.5,
				i * sh - p.height * sc * 0.5,
				p.width * sc * 0.5,
				i * sh - p.height * sc * 0.5,
			)
			p.line(
				i * sw - p.width * sc * 0.5,
				-p.height * sc * 0.5,
				i * sw - p.width * sc * 0.5,
				p.height * sc * 0.5,
			)
		}

		p.noStroke()
		for (let j = 0; j < 12; j++) {
			const cc = p.floor(p.random(38, 90) * 4)
			const size = span * 0.3 * p.random(2)
			const da = p.TAU / cc
			const ic = p.random(1)
			const dc = (1 / cc) * p.floor(prandom(1, p.random(4, 30)))

			const ampAngX = p.random(1.2)
			const iteAngX = p.floor(p.random(1, 4))
			const ampAngY = p.random(1.8)
			const iteAngY = p.floor(p.random(1, 5))

			const iteScl = p.floor(p.random(1, 5))

			const w = p.random(30, 60) * 0.6 * unit
			const h = p.random(2, 5) * 0.125 * unit
			const d = p.random(20, 60) * 0.6 * unit
			const sca = p.random(1, 40)

			const des = p.random(-400, 200) * unit

			for (let i = 0; i < cc; i++) {
				const val = p.map(i, 0, cc, 0, 1)
				const col = getColor(ic + dc * i)
				p.fill(col)
				p.ambientMaterial(col)
				p.push()
				p.translate(p.cos(da * i) * size, p.sin(da * i) * size, des)
				p.rotateZ(da * i)
				p.rotateX(ampAngX * p.cos(val * iteAngX * p.TAU))
				p.rotateY(ampAngY * p.cos(val * iteAngY * p.TAU))
				const ss = sca * p.cos(val * iteScl * p.TAU) * 0.2 + 0.8
				p.box(w * ss, h * ss, d * ss)
				p.pop()
			}
		}
		p.pop()
	}

	// Processing's random(low, high) returns low when high is not above it
	const prandom = (low: number, high: number): number => {
		return low >= high ? low : p.random(low, high)
	}

	// Position in [0, 1) mapped across the whole palette, interpolated between neighbors
	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % 1
		const n = colors.length
		const ind1 = Math.floor(v * n)
		const ind2 = (Math.floor(v * n) + 1) % n
		return p.lerpColor(
			p.color(colors[ind1]),
			p.color(colors[ind2]),
			(v * n) % 1,
		)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "arc",
	})
}

new p5(sketch)
