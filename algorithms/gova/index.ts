import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 320 space, scaled to the canvas
const SPACE_WIDTH = 960
const SPACE_HEIGHT = 320
const SKY = [
	"#D9D0D1",
	"#C2BAD0",
	"#AAA1CA",
	"#8B8FC6",
	"#7687BD",
	"#D2CBB3",
	"#E0D1A5",
	"#FFFFFF",
]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	const W = SPACE_WIDTH
	const H = SPACE_HEIGHT

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		let width = dimensions.width
		let height = width / 3
		if (height > dimensions.height) {
			height = dimensions.height
			width = height * 3
		}
		p.createCanvas(width, height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const getColor = (palette: string[], value: number): p5.Color => {
		const v = Math.abs(value) % palette.length
		const c1 = palette[p.floor(v) % palette.length]
		const c2 = palette[p.floor(v + 1) % palette.length]
		return p.lerpColor(p.color(c1), p.color(c2), (v % 1) ** 2)
	}

	const withAlpha = (c: p5.Color, alpha: number): p5.Color => {
		c.setAlpha(alpha)
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.push()
		p.scale(p.width / W)
		p.rectMode(p.CENTER)

		sky()

		p.fill("#99431F")
		p.rect(W * 0.5, H * 0.89, W, H * 0.22)

		const cc = 3800
		for (let i = 0; i < cc; i++) {
			const x = p.random(W * p.random(1) * 0.1, W)
			const y = H * 0.78
			const w = p.random(1, 4) * 0.6
			const mh = p.map(x, 0, W, 0.22, 0.06) ** 1.2 * 1.6
			const h =
				H * p.random(p.lerp(0.4, 0.5, p.map(i, 0, cc, 1, 0)), 0.62) * mh * 0.6
			p.push()
			p.translate(x, y - h * 0.4)
			p.rotate(p.random(-0.1, 0.1) * p.random(1))
			const base = p.lerpColor(
				p.color("#3F2016"),
				p.color("#5A1D0D"),
				p.random(1),
			)
			p.fill(
				withAlpha(
					p.lerpColor(base, p.color("#110704"), p.random(1) * p.random(1)),
					200,
				),
			)
			p.ellipse(0, 0, w * p.random(4, 5), h)
			p.fill(rcol())
			p.ellipse(0, -h * 0.5, h * p.random(0.06, 0.1), h * 0.1)
			p.pop()
		}

		pasto()
		arboles()
		p.pop()
	}

	const sky = (): void => {
		const det = p.random(0.004, 0.008)
		const des = p.random(10000)
		p.rectMode(p.CORNER)
		p.stroke(0, 20)
		for (let i = 0; i < 9000; i++) {
			const x = p.random(-80, W)
			const y = p.random(-40, H)
			let w = W * p.random(0.04, 0.12)
			let h = H * p.random(0.04, 0.08) * 0.4
			if (p.random(1) < 0.2) {
				w *= 0.1
				h *= 0.1
			}
			p.fill(
				getColor(
					SKY,
					p.noise(des + x * det, des + y * det) * 4 + p.random(0.4),
				),
			)
			p.push()
			p.translate(x, y)
			p.rotate(p.random(p.HALF_PI) * p.random(-1, 1) * p.random(1))
			p.rect(0, 0, w, h)
			p.pop()
		}

		const cc = p.floor(p.random(-2, 12))
		p.noStroke()
		p.fill(0)
		for (let i = 0; i < cc; i++) {
			p.ellipse(p.random(W), p.random(H * 0.75), 3, 3)
		}
		p.rectMode(p.CENTER)
	}

	const pasto = (): void => {
		const cc = 38000
		const c1 = p.color("#A14E24")
		const c2 = p.color("#954221")
		const c3 = p.color("#562811")
		const grass = (): p5.Color =>
			withAlpha(
				p.lerpColor(
					p.lerpColor(c1, c2, p.random(1)),
					c3,
					p.random(1) * p.random(1),
				),
				200,
			)
		for (let i = 0; i < cc; i++) {
			const x = p.random(W * p.random(1) * 0.1, W)
			const z = p.random(1)
			const y = H * p.lerp(0.78, 1, z)
			const w = p.random(1, 4) * 0.6
			const mh = p.map(x, 0, W, 0.22, 0.06) ** 1.2 * 1.6
			const h =
				H * p.random(p.lerp(0.4, 0.5, p.map(i, 0, cc, 1, 0)), 0.62) * mh * 0.6
			p.push()
			p.translate(x, y - h * 0.4)
			p.rotate(p.random(-0.1, 0.1) * p.random(1))
			p.fill(grass())
			p.ellipse(0, 0, w * p.random(1, 5) * z, h * z)
			p.fill(grass())
			p.ellipse(0, -h * z * 0.5, h * z * 0.1, h * z * 0.1)
			p.pop()
		}
	}

	const arboles = (): void => {
		const cc = 70
		for (let i = 0; i < cc; i++) {
			const x = p.random(W * p.random(1) * 0.03, W)
			const y =
				H *
				(0.78 +
					p.random(0, 0.22) * p.random(1) * p.random(0.3, 1) * p.random(0.5, 1))
			p.random(1, 5)
			const mh = p.map(x, 0, W, 1, 0.3) ** 1.2
			const h =
				H * p.random(p.lerp(0.1, 0.5, p.map(i, 0, cc, 1, 0)), 0.62) * mh * 1.3
			p.fill(255)
			arbol(x, y, x, y - h, 8)
		}
	}

	const arbol = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		sub: number,
	): void => {
		let ax = x1
		let ay = y1
		for (let i = 0; i < sub; i++) {
			const mix = p.map(i, 0, sub - 1, 0, 1) ** 0.5
			const x = p.lerp(x1, x2, mix) + p.random(-4, 4)
			const y = p.lerp(y1, y2, mix) + p.random(-4, 4)
			if (i > 0) {
				p.stroke(0)
				p.line(ax, ay, x, y)
			}
			ax = x
			ay = y
			p.ellipse(x, y, 4, 4)
			p.rect(x, y, 20 * (1 - mix), 1)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gova",
	})
}

new p5(sketch)
