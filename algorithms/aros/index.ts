import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ring: p5.Geometry | null = null
	let speeds: [number, number, number] = [0, 0, 0]
	let startTime = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// The ring is the same every frame, only its rotation changes: build it once per seed
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const det = p.random(0.01)
		speeds = [p.random(-0.1, 0.1), p.random(-0.1, 0.1), p.random(-0.1, 0.1)]
		const s = DESIGN_SIZE * p.random(0.4, 0.8)
		const h = DESIGN_SIZE * p.random(0.04, 0.1)
		const g = DESIGN_SIZE * p.random(0.008, 0.012)
		if (ring) p.freeGeometry(ring)
		ring = p.buildGeometry(() => aro(s, h, g, det))
		startTime = p.millis()
	}

	// A flat ring (a short tube with a thick wall), colored by 3D noise at every vertex
	const aro = (s: number, h: number, g: number, det: number): void => {
		const r1 = s * 0.5
		const r2 = r1 - g
		const res = 128
		const da = p.TWO_PI / res
		const sub = 16
		const half = h * 0.5
		const hh = h / sub

		const vert = (x: number, y: number, z: number): void => {
			p.fill(
				getInterpolatedColor(
					p,
					colors,
					p.noise(x * det, y * det, z * det) * colors.length * 2,
				),
			)
			p.vertex(x, y, z)
		}
		const quad = (
			a: [number, number, number],
			b: [number, number, number],
			c: [number, number, number],
			d: [number, number, number],
		): void => {
			for (const v of [a, b, c, a, c, d]) vert(v[0], v[1], v[2])
		}

		p.noStroke()
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < res; i++) {
			const a1 = da * i
			const a2 = a1 + da
			const x1 = p.cos(a1)
			const y1 = p.sin(a1)
			const x2 = p.cos(a2)
			const y2 = p.sin(a2)
			for (let j = 0; j < sub; j++) {
				const h1 = -half + hh * j
				const h2 = h1 + hh
				// Outer wall, inner wall, bottom and top faces
				quad(
					[x1 * r1, y1 * r1, h1],
					[x2 * r1, y2 * r1, h1],
					[x2 * r1, y2 * r1, h2],
					[x1 * r1, y1 * r1, h2],
				)
				quad(
					[x1 * r2, y1 * r2, h1],
					[x2 * r2, y2 * r2, h1],
					[x2 * r2, y2 * r2, h2],
					[x1 * r2, y1 * r2, h2],
				)
				quad(
					[x1 * r2, y1 * r2, h1],
					[x2 * r2, y2 * r2, h1],
					[x2 * r1, y2 * r1, h1],
					[x1 * r1, y1 * r1, h1],
				)
				quad(
					[x1 * r2, y1 * r2, h2],
					[x2 * r2, y2 * r2, h2],
					[x2 * r1, y2 * r1, h2],
					[x1 * r1, y1 * r1, h2],
				)
			}
		}
		p.endShape()
	}

	p.draw = (): void => {
		if (!ring) return
		p.background(0)
		p.lights()
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		p.scale(unit)
		const time = (p.millis() - startTime) * 0.001
		p.rotateX(time * speeds[0])
		p.rotateY(time * speeds[1])
		p.rotateZ(time * speeds[2])
		p.noStroke()
		p.model(ring)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "aros",
	})
}

new p5(sketch)
