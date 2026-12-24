import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// trianguloSSS (2015): a hundred triangles in two random colors, one corner of each
// darkened so its fill fades across it, with soft shadows, over a dark vertical
// gradient and scattered thin crosses
// The Processing sketch was 600 x 600 (P2D, per-vertex colors) and built its colors
// in code
const BASE = 600

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const rgb = (): p5.Color =>
		p.color(p.random(256), p.random(256), p.random(256))

	// Adds up to m (m < 0 darkens) to each channel
	const mod = (c: p5.Color, m: number): p5.Color =>
		p.color(
			p.red(c) + p.random(m),
			p.green(c) + p.random(m),
			p.blue(c) + p.random(m),
		)

	// Shifts the HSB brightness (0 to 256)
	const bright = (c: p5.Color, v: number): p5.Color => {
		p.push()
		p.colorMode(p.HSB, 256, 256, 256)
		const a = p.color(p.hue(c), p.saturation(c), p.brightness(c) + v)
		p.pop()
		return a
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / BASE
		const w = p.width / unit
		const h = p.height / unit
		p.clear()
		p.push()
		// Processing coordinates: origin top left, in sketch units
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)

		p.noStroke()
		p.beginShape()
		p.fill(20)
		p.vertex(0, 0)
		p.vertex(w, 0)
		p.fill(50)
		p.vertex(w, h)
		p.vertex(0, h)
		p.endShape(p.CLOSE)

		const palette = [rgb(), rgb()]
		const rcol = (): p5.Color => palette[p.floor(p.random(palette.length))]
		const count = p.round((100 * w * h) / (BASE * BASE))
		for (let i = 0; i < count; i++) {
			const c = 3
			const ang = p.random(p.TWO_PI)
			const da = p.TWO_PI / c
			const x = p.random(w)
			const y = p.random(h)
			const r = p.random(5, 80)
			const col = rcol()
			const corners: [number, number][] = []
			for (let j = 0; j < c; j++) {
				corners.push([x + p.cos(ang + da * j) * r, y + p.sin(ang + da * j) * r])
			}
			p.noFill()
			p.stroke(0, 8)
			for (let k = 6; k > 0; k--) {
				p.strokeWeight(k)
				p.beginShape()
				for (const [vx, vy] of corners) p.vertex(vx, vy)
				p.endShape(p.CLOSE)
			}
			p.noStroke()
			p.beginShape()
			for (let j = 0; j < c; j++) {
				p.fill(j === 0 ? bright(mod(col, -20), -10) : col)
				p.vertex(corners[j][0], corners[j][1])
			}
			p.endShape(p.CLOSE)
		}

		p.strokeCap(p.SQUARE)
		for (let i = 0; i < 50; i++) {
			const r = p.random(5) * p.random(1)
			const x = p.random(w)
			const y = p.random(h)
			p.stroke(rcol())
			p.strokeWeight(r * 0.8)
			p.line(x - r, y - r, x + r, y + r)
			p.line(x - r, y + r, x + r, y - r)
		}
		p.strokeCap(p.ROUND)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "triangulosss",
	})
}

new p5(sketch)
