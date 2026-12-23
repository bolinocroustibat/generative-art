import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 720 x 720, seen by a PeasyCam 1200 px away
const DESIGN_SIZE = 720

type Rgb = [number, number, number]

// Ribbons wound around a torus, their colors flowing along them with time.
// PeasyCam becomes orbitControl around the same starting view.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		palette = colors.map((c) => {
			const color = p.color(c)
			return [p.red(color), p.green(color), p.blue(color)]
		})
		seed = p.floor(p.random(9999999))
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.perspective(p.PI / 3, p.width / p.height, eyeZ / 10, eyeZ * 10)
		p.camera(0, 0, 1200 * unit, 0, 0, 0, 0, 1, 0)
	}

	p.draw = (): void => {
		p.orbitControl()
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(20)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE

		const radius = DESIGN_SIZE * unit * p.random(0.3, 0.44)
		const res = 1024
		const da = p.TWO_PI / res

		const ite = p.floor(p.random(1, p.random(31)))
		const di = (p.TWO_PI * ite) / res
		const r2 = radius * p.random(0.1, 0.4)
		const amp = p.random(20) * unit
		p.noStroke()
		const cc = p.floor(p.random(2, p.random(21)))
		const time = p.millis()

		// Every ribbon segment goes in one batch of triangles
		p.beginShape(p.TRIANGLES)
		for (let j = 0; j < cc; j++) {
			const dd = (j * res) / cc
			const ic = time * p.random(0.01)
			const dc = p.random(1) * p.random(1) * p.random(1)
			for (let i = 0; i <= res; i++) {
				const a1 = da * i
				const a2 = di * i + dd
				const rr = radius + p.sin(a2) * r2
				const xx1 = p.cos(a1) * rr
				const yy1 = p.sin(a1) * rr
				const zz1 = p.cos(a2) * r2
				const dx1 = p.cos(a1 + p.HALF_PI) * amp
				const dy1 = p.sin(a1 + p.HALF_PI) * amp
				const xx2 = p.cos(a1 + da) * rr
				const yy2 = p.sin(a1 + da) * rr
				const zz2 = p.cos(a2 + di) * r2
				const dx2 = p.cos(a1 + da + p.HALF_PI) * amp
				const dy2 = p.sin(a1 + da + p.HALF_PI) * amp
				const [r1, g1, b1] = getColor(ic + dc * i)
				const [r2c, g2c, b2c] = getColor(ic + dc * (i + 1))
				const quad: [number, number, number, boolean][] = [
					[xx1 - dx1, yy1 - dy1, zz1, true],
					[xx1 + dx1, yy1 + dy1, zz1, true],
					[xx2 + dx2, yy2 + dy2, zz2, false],
					[xx1 - dx1, yy1 - dy1, zz1, true],
					[xx2 + dx2, yy2 + dy2, zz2, false],
					[xx2 - dx2, yy2 - dy2, zz2, false],
				]
				for (const [x, y, z, first] of quad) {
					if (first) p.fill(r1, g1, b1, 200)
					else p.fill(r2c, g2c, b2c, 200)
					p.vertex(x, y, z)
				}
			}
		}
		p.endShape()
	}

	const getColor = (value: number): Rgb => {
		const n = palette.length
		const v = value % n
		const c1 = palette[p.floor(v % n)]
		const c2 = palette[p.floor((v + 1) % n)]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
		},
		algorithmName: "torus",
	})
}

new p5(sketch)
