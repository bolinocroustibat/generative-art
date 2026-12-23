import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rx = 0
	let ry = 0
	let rz = 0
	let cc = 0
	let ck = 0
	let layer = 0
	let unit = 1
	const FRAME_BUDGET = 40

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (): p5.Color =>
		getInterpolatedColor(p, colors, p.random(colors.length))

	const canvas = (): HTMLCanvasElement =>
		(p.drawingContext as WebGLRenderingContext).canvas as HTMLCanvasElement

	const generate = (): void => {
		p.randomSeed(seed)
		// The Processing sketch was 960 x 960
		unit = p.min(p.width, p.height) / 960
		p.background(getColor())
		rx = p.random(-0.4, 0.4)
		ry = p.random(-0.4, 0.4)
		rz = p.random(-0.4, 0.4)
		cc = p.floor(p.random(20, 100))
		ck = p.floor(p.random(1, p.random(1, 40)))
		layer = 0
		canvas().dataset.done = "false"
		p.loop()
	}

	// Up to hundreds of thousands of discs: the stacked layers are drawn over several frames
	p.draw = (): void => {
		if (colors.length === 0) return
		if (layer >= ck) {
			if (p.isLooping()) {
				p.noLoop()
				canvas().dataset.done = "true"
			}
			return
		}

		// Processing's default perspective camera
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.perspective(p.PI / 3, p.width / p.height, eyeZ / 10, eyeZ * 10)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		p.rotateX(rx)
		p.rotateY(ry)
		p.rotateZ(rz)

		const des = p.max(p.width, p.height) * 1.2
		const ss = (des * 2) / cc
		p.strokeWeight(1)
		p.stroke(0, 20)
		const start = performance.now()
		while (layer < ck && performance.now() - start < FRAME_BUDGET) {
			const k = layer
			const s = p.map(k, 0, ck, ss, 0)
			for (let j = 0; j < cc; j++) {
				for (let i = 0; i < cc; i++) {
					const xx = p.map(i, 0, cc, -des, des)
					const yy = p.map(j, 0, cc, -des, des)
					p.push()
					p.translate(xx, yy, k * 5 * unit)
					p.fill(getColor())
					p.ellipse(0, 0, s, s)
					p.pop()
				}
			}
			layer++
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pepi",
	})
}

new p5(sketch)
