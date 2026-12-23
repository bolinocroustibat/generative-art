import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Circles made of gradient triangles, nested six around each other over five levels.
// Processing's P2D blends per-vertex fills; the port draws them in WEBGL as one batch.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: Rgb[] = []
	// Triangles of the current image: x, y and r, g, b per vertex
	let triangles: number[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		palette = colors.map((c) => {
			const color = p.color(c)
			return [p.red(color), p.green(color), p.blue(color)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		triangles = []
		const [br, bg, bb] = getColor(p.random(colors.length * 2))
		p.background(br, bg, bb)

		const s = p.width * p.random(1, 10)
		const a = p.random(p.TWO_PI)
		const x = p.width / 2 + p.cos(a) * s * 0.2
		const y = p.height / 2 + p.sin(a) * s * 0.2
		circleRec(x, y, s, 5)

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < triangles.length; i += 5) {
			p.fill(triangles[i + 2], triangles[i + 3], triangles[i + 4])
			p.vertex(triangles[i], triangles[i + 1])
		}
		p.endShape()
		p.pop()
	}

	const circleRec = (x: number, y: number, s: number, lvl: number): void => {
		const r = s * 0.3
		const ss = r * 0.9
		// The original's fill() here is overridden by the per-vertex fills
		getColor(p.random(colors.length * 2))
		circle(x, y, s)
		if (lvl <= 0) return
		const cc = 6
		const da = p.TWO_PI / cc
		const a = p.random(p.TWO_PI)
		for (let i = 0; i < cc; i++) {
			circleRec(
				x + p.cos(a + da * i) * r,
				y + p.sin(a + da * i) * r,
				ss,
				lvl - 1,
			)
		}
	}

	const circle = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const res = 120
		const da = p.TWO_PI / res
		const a = p.random(p.TWO_PI)
		const rr = r * p.random(0.5, 1) * p.random(1)
		const aa = p.random(p.TWO_PI)
		const cx = p.cos(aa) * rr
		const cy = p.sin(aa) * rr

		const cc = getColor(p.random(colors.length * 2))
		const ic = p.random(colors.length * 2)
		const dc = p.random(colors.length * p.random(1))

		// Circles outside the canvas or smaller than a pixel add nothing to the image
		if (
			x + r < 0 ||
			x - r > p.width ||
			y + r < 0 ||
			y - r > p.height ||
			r < 0.3
		) {
			return
		}

		for (let i = 0; i < res; i++) {
			const c1 = getColor(ic + p.map(p.abs(i - res * 0.5) * 2, 0, res, 0, dc))
			const c2 = getColor(
				ic + p.map(p.abs(i - res * 0.5 + 1) * 2, 0, res, 0, dc),
			)
			const a1 = da * i + a
			const a2 = da * (i + 0.05) + a + da
			triangles.push(x + p.cos(a1) * r, y + p.sin(a1) * r, ...c1)
			triangles.push(x + p.cos(a2) * r, y + p.sin(a2) * r, ...c2)
			triangles.push(x + cx, y + cy, ...cc)
		}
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
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circlescirclescircles",
	})
}

new p5(sketch)
