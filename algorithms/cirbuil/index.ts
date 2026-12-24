import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Vec3 = [number, number, number]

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

	const canvasElement = (): HTMLCanvasElement =>
		(p.drawingContext as WebGL2RenderingContext).canvas as HTMLCanvasElement

	// The scene is heavy, so it is built on the next frame and flagged done afterwards
	p.draw = (): void => {
		render()
		p.noLoop()
		canvasElement().dataset.done = "true"
	}

	const generate = (): void => {
		canvasElement().dataset.done = "false"
		p.loop()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const render = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		// Drawn in a 960 x 960 space, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const fov = p.PI / p.random(1.14, 1.3)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 100)

		p.push()
		p.scale(unit)
		p.translate(p.random(-4, 4), p.random(-4, 4), 710)
		const rot = 0.11
		p.rotateX(p.random(-rot, rot))
		p.rotateY(p.random(-rot, rot))
		p.rotateZ(p.random(-rot, rot))

		const size = 960 * 1.8
		const sub = 150
		const div = 80

		p.lights()
		p.noStroke()
		p.beginShape(p.QUADS)
		for (let j = 0; j < sub; j++) {
			const r1 = p.map(j, 0, sub, 0, size) + 0.2
			const r2 = p.map(j + 1, 0, sub, 0, size) - 0.2
			const v = p.map(j, 0, sub, 0, 1) ** 2
			const v2 = 0.8 + v * 0.2
			const ss = 260
			for (let i = 0; i < div; i++) {
				const a1 = p.map(i, 0, div, 0, p.TAU)
				const a2 = p.map(i + 1, 0, div, 0, p.TAU)
				const hh =
					p.random(v * ss * v2, ss * v2) *
					p.random(1) *
					p.random(p.random(0.6, 2)) *
					0.35
				let col = rcol()
				const shw = p.lerpColor(col, p.color(0), 0.1)
				col = rcol()

				const ar1 = r1 + 2
				const ar2 = r2 + 2
				const at = (a: number, r: number, z: number): Vec3 => [
					p.cos(a) * r,
					p.sin(a) * r,
					z,
				]
				const center = at((a1 + a2) / 2, (ar1 + ar2) / 2, hh / 2)

				quad(
					center,
					[col, col, col, col],
					[at(a1, ar1, hh), at(a2, ar1, hh), at(a2, ar2, hh), at(a1, ar2, hh)],
				)
				quad(
					center,
					[col, col, shw, shw],
					[at(a1, ar1, hh), at(a2, ar1, hh), at(a2, ar1, 0), at(a1, ar1, 0)],
				)
				quad(
					center,
					[col, col, shw, shw],
					[at(a2, ar1, hh), at(a2, ar2, hh), at(a2, ar1, 0), at(a2, ar2, 0)],
				)
				quad(
					center,
					[col, col, shw, shw],
					[at(a2, ar2, hh), at(a1, ar2, hh), at(a1, ar2, 0), at(a2, ar2, 0)],
				)
				quad(
					center,
					[col, col, shw, shw],
					[at(a1, ar2, hh), at(a1, ar1, hh), at(a1, ar1, 0), at(a1, ar2, 0)],
				)
			}
		}
		p.endShape()
		p.pop()
	}

	// A quad lit with a normal pointing away from the block center
	const quad = (center: Vec3, cols: p5.Color[], v: Vec3[]): void => {
		const u = minus(v[1], v[0])
		const w = minus(v[3], v[0])
		let n: Vec3 = [
			u[1] * w[2] - u[2] * w[1],
			u[2] * w[0] - u[0] * w[2],
			u[0] * w[1] - u[1] * w[0],
		]
		const mid = minus(v[0], center)
		if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] < 0) {
			n = [-n[0], -n[1], -n[2]]
		}
		const len = Math.hypot(n[0], n[1], n[2]) || 1
		p.normal(n[0] / len, n[1] / len, n[2] / len)
		for (let i = 0; i < 4; i++) {
			p.fill(cols[i])
			p.vertex(v[i][0], v[i][1], v[i][2])
		}
	}

	const minus = (a: Vec3, b: Vec3): Vec3 => [
		a[0] - b[0],
		a[1] - b[1],
		a[2] - b[2],
	]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cirbuil",
	})
}

new p5(sketch)
