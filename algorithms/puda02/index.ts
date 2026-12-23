import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Vec = { x: number; y: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let unit = 1
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// Palette position in [0, 1), wrapping around the palette
	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % 1
		const ind1 = p.floor(v * colors.length)
		const ind2 = (ind1 + 1) % colors.length
		return p.lerpColor(
			p.color(colors[ind1]),
			p.color(colors[ind2]),
			(v * colors.length) % 1,
		)
	}

	const withAlpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	const generate = (): void => {
		p.blendMode(p.BLEND)
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#010101")
		p.blendMode(p.ADD)
		unit = p.min(p.width, p.height) / 960
		desAng = p.random(1000)
		detAng = p.random(0.002, 0.01) * 0.1
		desDes = p.random(1000)
		detDes = p.random(0.002, 0.01) * 0.2

		const cc = p.floor(p.random(300, 360))
		const bb = 20 * unit
		const ss = (p.height - bb * 2) / cc

		p.strokeWeight(1.4 * unit)
		p.stroke(255, 20)
		const ic = p.random(1)
		const dc = p.random(0.002) * p.random(1)
		p.noFill()
		for (let j = 0; j < cc; j++) {
			p.stroke(withAlpha(getColor(ic + dc * j), 40))
			nline(bb, bb + j * ss, p.width - bb, bb + j * ss)
		}
	}

	const nline = (x1: number, y1: number, x2: number, y2: number): void => {
		const cc = p.floor(p.dist(x1, y1, x2, y2) / unit)
		p.beginShape()
		for (let i = 0; i < cc; i++) {
			const v = p.map(i, 0, cc - 1, 0, 1)
			const pt = desform(p.lerp(x1, x2, v), p.lerp(y1, y2, v))
			p.vertex(pt.x, pt.y)
		}
		p.endShape()
	}

	const desform = (x: number, y: number): Vec => {
		const nx = x / unit
		const ny = y / unit
		const ang =
			simplexNoise(desAng + nx * detAng, desAng + ny * detAng) * p.TAU * 3
		const des =
			simplexNoise(desDes + nx * detDes, desDes + ny * detDes) * 30 * unit
		return { x: x + p.cos(ang) * des, y: y + p.sin(ang) * des }
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "puda02",
	})
}

new p5(sketch)
