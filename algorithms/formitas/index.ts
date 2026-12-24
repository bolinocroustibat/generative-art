import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colours: p5.Color[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	// The sketch builds its own palette: white plus evenly spaced HSB hues
	const createPalette = (): void => {
		const c = p.floor(p.random(2, 6))
		colours = []
		p.colorMode(p.HSB, 256, 256, 256, 256)
		const dc = 256 / c
		const dd = p.floor(p.random(256))
		colours.push(p.color(256))
		for (let i = 0; i < c; i++) {
			colours.push(p.color((dd + dc * i) % 256, p.random(180, 240), 255))
		}
		p.colorMode(p.RGB, 255)
	}

	const rcol = (): p5.Color => colours[p.floor(p.random(colours.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		createPalette()
		p.background(rcol())

		// The original is 960 x 960: sizes follow the short side
		const unit = p.min(p.width, p.height) / 960
		p.noStroke()
		const c = p.floor(p.random(20, 120))
		for (let i = 0; i < c; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const r = p.random(20, 400) * p.random(1) * p.random(1) * unit
			const rnd = p.floor(p.random(4))
			const col = rcol()

			p.fill(col)
			if (rnd === 0) poly(x, y, r, p.floor(p.random(3, 9)), 0)

			if (rnd === 1) {
				const cc = p.floor(p.random(3, 30))
				const w = (p.random(40, 20 + cc * 20) / cc) * unit
				const h = w * p.random(2, 5)
				const amp = p.random(0.1, 0.95)
				for (let j = 0; j < cc; j++) {
					p.rect(x + w * j - w / 2, y - h / 2, w * amp, h)
				}
			}

			if (rnd === 2) {
				cross(x, y, r * p.random(1), p.random(0.2, 0.5), p.PI / 4)
			}

			if (rnd === 3) {
				if (p.random(1) < 0.7) {
					p.ellipse(x, y, r, r)
				} else {
					const dd = p.random(0.1, 0.5)
					p.noStroke()
					p.ellipse(x, y, r * dd, r * dd)
					p.noFill()
					p.stroke(col)
					p.ellipse(x, y, r, r)
					p.noStroke()
				}
			}
		}
	}

	const poly = (
		x: number,
		y: number,
		d: number,
		c: number,
		a: number,
	): void => {
		const r = d * 0.5
		const da = p.TWO_PI / c
		p.beginShape()
		for (let i = 0; i < c; i++) {
			const ang = a + da * i
			p.vertex(x + p.cos(ang) * r, y + p.sin(ang) * r)
		}
		p.endShape(p.CLOSE)
	}

	const cross = (
		x: number,
		y: number,
		d: number,
		amp: number,
		a: number,
	): void => {
		const r = d * 0.5
		const r2 = r * amp
		const da = p.HALF_PI
		const dd = p.dist(0, 0, r2, r2) / 2
		p.beginShape()
		for (let i = 0; i < 4; i++) {
			const ang = a + da * i
			const dx = p.cos(ang + p.HALF_PI) * dd
			const dy = p.sin(ang + p.HALF_PI) * dd
			p.vertex(x + p.cos(ang) * r - dx, y + p.sin(ang) * r - dy)
			p.vertex(x + p.cos(ang) * r + dx, y + p.sin(ang) * r + dy)
			p.vertex(
				x + p.cos(a + da * (i + 0.5)) * r2,
				y + p.sin(a + da * (i + 0.5)) * r2,
			)
		}
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "formitas",
	})
}

new p5(sketch)
