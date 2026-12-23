import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import hueSource from "./hue.frag?raw"

type Rgb = [number, number, number]
type Vertex = [number, number, Rgb, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let hue: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for the per-vertex color gradients of the original P2D renderer
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		hue = createProcessingFilter(p, hueSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): Rgb => {
		const n = colors.length
		const v = value % n
		const c1 = colors[p.floor(v % n)]
		const c2 = colors[p.floor((v + 1) % n)]
		const m = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * m,
			c1[1] + (c2[1] - c1[1]) * m,
			c1[2] + (c2[2] - c1[2]) * m,
		]
	}

	const rampColor = (x: number, y: number, det: number): Rgb => {
		const xx = p.noise(x * det + 2.4, y * det + 3.1)
		const yy = p.noise(x * det + 20.4, y * det + 323.1)
		return getColor(
			p.lerp(xx, yy, p.noise(x * det + 21, y * det + 45.3)) * colors.length * 2,
		)
	}

	// Convex polygon as a triangle fan inside the open TRIANGLES shape
	const fan = (vertices: Vertex[]): void => {
		const [x0, y0, c0, a0] = vertices[0]
		for (let i = 1; i < vertices.length - 1; i++) {
			const [x1, y1, c1, a1] = vertices[i]
			const [x2, y2, c2, a2] = vertices[i + 1]
			p.fill(c0[0], c0[1], c0[2], a0)
			p.vertex(x0, y0)
			p.fill(c1[0], c1[1], c1[2], a1)
			p.vertex(x1, y1)
			p.fill(c2[0], c2[1], c2[2], a2)
			p.vertex(x2, y2)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Processing's default background, seen through the gaps of the first layer
		p.background(204)
		p.noStroke()

		const black: Rgb = [0, 0, 0]
		// The original grid is 1.4 times a 960 x 960 canvas, so it covers the diagonal
		const size = (p.dist(0, 0, p.width, p.height) * 1.4) / p.sqrt(2)
		const unit = size / (960 * 1.4)

		for (let c = 0; c < 10; c++) {
			p.push()
			p.rotate(p.random(p.TWO_PI))

			const cc = p.floor(p.random(5, p.random(30, 60)))
			const ss = size / cc

			p.translate(-size * 0.5, -size * 0.5)

			// fill(rcol()) in the original, hidden by the per-vertex colors
			p.random(colors.length)
			const amp = p.random(0.8)
			const det = p.random(0.008) / unit
			const sss = ss * amp * 0.5
			p.beginShape(p.TRIANGLES)
			for (let j = 0; j < cc; j++) {
				for (let i = 0; i < cc; i++) {
					const xx = i * ss
					const yy = j * ss
					const hex: [number, number][] = [
						[xx - sss, yy],
						[xx - sss, yy + sss],
						[xx, yy + sss],
						[xx + sss, yy],
						[xx + sss, yy - sss],
						[xx, yy - sss],
					]
					fan(hex.map(([x, y]): Vertex => [x, y, rampColor(x, y, det), 255]))
					fan([
						[xx, yy, black, 80],
						[xx - sss, yy, black, 80],
						[xx, yy - sss, black, 40],
						[xx + sss, yy - sss, black, 40],
					])
					fan([
						[xx, yy, black, 80],
						[xx, yy + sss, black, 80],
						[xx + sss, yy, black, 200],
						[xx + sss, yy - sss, black, 200],
					])
				}
			}
			p.endShape()
			p.pop()

			applyProcessingFilter(p, hue, { hue: p.random(0.2) })
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "boxes",
	})
}

new p5(sketch)
