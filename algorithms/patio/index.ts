import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 px square
const BASE = 960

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

	const getColor = (): p5.Color =>
		getInterpolatedColor(p, colors, p.random(colors.length))

	const box = (
		x: number,
		y: number,
		z: number,
		w: number,
		h: number,
		d: number,
	): void => {
		p.push()
		p.translate(x, y, z)
		p.box(w, h, d)
		p.pop()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		// Processing's default camera with a wider field of view
		const unit = p.min(p.width, p.height) / BASE
		const fov = p.PI / p.random(1.02, 1.3)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 100)
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)

		p.push()
		p.scale(unit)
		const mr = p.HALF_PI * 0.12
		p.rotateX(p.random(-mr, mr))
		p.rotateY(p.random(-mr, mr))
		p.rotateZ(p.random(p.TWO_PI))

		const ss = BASE * p.random(0.2, 0.8)
		const hh = BASE
		const h2 = ss * 0.006
		p.noStroke()

		p.ambientLight(60, 60, 60)
		p.pointLight(200, 200, 200, 0, 0, hh * 0.5)
		p.pointLight(80, 80, 80, 0, 0, hh)

		// Floor: a cross of five tiles with inner squares and dots
		p.rectMode(p.CENTER)
		p.fill(getColor())
		p.rect(0, 0, ss, ss)
		p.rect(-ss, 0, ss, ss)
		p.rect(ss, 0, ss, ss)
		p.rect(0, ss, ss, ss)
		p.rect(0, -ss, ss, ss)

		p.fill(getColor())
		p.rect(0, 0, ss * 0.6, ss * 0.6)
		p.ellipse(-ss, 0, ss * 0.2, ss * 0.2)
		p.ellipse(ss, 0, ss * 0.2, ss * 0.2)
		p.ellipse(0, ss, ss * 0.2, ss * 0.2)
		p.ellipse(0, -ss, ss * 0.2, ss * 0.2)

		// Walls around the courtyard
		p.fill(getColor())
		box(-ss * 1.5, -ss * 1.5, hh * 0.5, ss * 1.4, ss * 1.4, hh)
		box(+ss * 1.5, -ss * 1.5, hh * 0.5, ss * 1.4, ss * 1.4, hh)
		box(+ss * 1.5, +ss * 1.5, hh * 0.5, ss * 1.4, ss * 1.4, hh)
		box(-ss * 1.5, +ss * 1.5, hh * 0.5, ss * 1.4, ss * 1.4, hh)

		box(-ss * 2.5, 0, hh * 0.5, ss * 1.4, ss * 2, hh)
		box(+ss * 2.5, 0, hh * 0.5, ss * 1.4, ss * 2, hh)
		box(0, -ss * 2.5, hh * 0.5, ss * 2, ss * 1.4, hh)
		box(0, +ss * 2.5, hh * 0.5, ss * 2, ss * 1.4, hh)

		// Columns
		const columns: [number, number][] = [
			[0.54, 0.54],
			[0.54, 1.54],
			[1.54, 0.54],
		]
		for (const [cx, cy] of columns) {
			box(-ss * cx, -ss * cy, hh * 0.5, ss * 0.1, ss * 0.1, hh)
			box(+ss * cx, -ss * cy, hh * 0.5, ss * 0.1, ss * 0.1, hh)
			box(+ss * cx, +ss * cy, hh * 0.5, ss * 0.1, ss * 0.1, hh)
			box(-ss * cx, +ss * cy, hh * 0.5, ss * 0.1, ss * 0.1, hh)
		}

		// Floor slabs stacked up the walls, one color per level
		const dd = ss * 0.06
		const cc = 80
		for (let i = 0; i < cc; i++) {
			const hhh = dd * i - h2
			p.fill(getColor())
			box(-ss * 2.5, 0, hhh, ss * 2, ss * 2, h2)
			box(+ss * 2.5, 0, hhh, ss * 2, ss * 2, h2)
			box(0, -ss * 2.5, hhh, ss * 2, ss * 2, h2)
			box(0, +ss * 2.5, hhh, ss * 2, ss * 2, h2)

			box(-ss * 1.5, -ss * 1.5, hhh, ss * 2, ss * 2, h2)
			box(+ss * 1.5, -ss * 1.5, hhh, ss * 2, ss * 2, h2)
			box(+ss * 1.5, +ss * 1.5, hhh, ss * 2, ss * 2, h2)
			box(-ss * 1.5, +ss * 1.5, hhh, ss * 2, ss * 2, h2)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "patio",
	})
}

new p5(sketch)
