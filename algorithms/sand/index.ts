import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960

// A winding dune ridge down the canvas: thin horizontal strips with gradient
// fills on each side of a sine-driven line, shaded darker toward the edges.
// WEBGL keeps the per-vertex gradients of the original P2D renderer.
const sketch = (p: p5) => {
	let seed: number
	let colors: p5.Color[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const palette = await getColorPalette()
		colors = palette.map((hex) => p.color(hex))
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): p5.Color => {
		const v = p.abs(value) % colors.length
		const c1 = colors[p.floor(v % colors.length)]
		const c2 = colors[p.floor((v + 1) % colors.length)]
		return p.lerpColor(c1, c2, v % 1)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)
		p.push()
		// Processing origin: top left corner
		p.translate(-p.width / 2, -p.height / 2)

		const io = p.random(1)
		const mo = p.random(1, 3.5)
		const ia = p.random(1)
		const ma = p.random(0, 3)
		const amp = p.random(0.1, 0.3)
		const aa = amp * p.random(1) * p.random(0.5, 1)
		const mx1 = p.random(0.4, 0.6)
		const mx2 = p.random(0.4, 0.6)

		const w = p.width
		const h = p.height
		const dy = (2 * h) / DESIGN_SIZE
		const ridge = (y: number): number => {
			const v = y / h
			const a = amp + p.cos(ia + ma * v) * aa
			return w * (p.lerp(mx1, mx2, v) + p.cos(io + v * p.TWO_PI * mo) * a)
		}

		const right1 = getColor(colors.length * 0.2)
		const right2 = getColor(colors.length - 1)
		const left1 = getColor(0)
		const left2 = getColor(colors.length * 0.4)

		p.noStroke()
		p.beginShape(p.QUADS)
		for (let y1 = 0; y1 <= h; y1 += dy) {
			const y2 = y1 + dy
			const x1 = ridge(y1)
			const x2 = ridge(y2)

			p.fill(right1)
			p.vertex(x1, y1)
			p.vertex(x2, y2)
			p.fill(right2)
			p.vertex(w, y2)
			p.vertex(w, y1)

			p.fill(left1)
			p.vertex(x1, y1)
			p.vertex(x2, y2)
			p.fill(left2)
			p.vertex(0, y2)
			p.vertex(0, y1)

			for (const edge of [w, 0]) {
				p.fill(0, 0)
				p.vertex(x2, y2)
				p.fill(0, 10)
				p.vertex(edge, y2)
				p.fill(0, 20)
				p.vertex(edge, y1)
				p.fill(0, 10)
				p.vertex(x1, y1)
			}
		}
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "sand",
	})
}

new p5(sketch)
