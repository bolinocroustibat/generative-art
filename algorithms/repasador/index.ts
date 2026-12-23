import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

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
		// The original is P3D but draws flat lines and discs only
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		p.background("#010101")
		p.blendMode(p.ADD)

		// The Processing sketch was 960 x 960
		unit = p.min(p.width, p.height) / 960

		desAng = p.random(1000)
		detAng = p.random(0.002, 0.01) * 0.05
		desDes = p.random(1000)
		detDes = p.random(0.002, 0.01) * 0.2

		const cc = p.floor(p.random(300, 360) * 0.3)
		const bb = 20 * unit
		// Separate spacings so the square grid of the original stretches to the canvas
		const sx = (p.width - bb * 2) / cc
		const sy = (p.height - bb * 2) / cc

		const ic = p.random(1)
		const dc = p.random(0.05) * p.random(1)
		p.noFill()
		p.strokeWeight(5 * unit)
		for (let j = 0; j <= cc; j++) {
			p.stroke(withAlpha(getColor(ic + dc * j), 240))
			nline(bb, bb + j * sy, p.width - bb, bb + j * sy)
		}

		p.strokeWeight(2 * unit)
		for (let j = 0; j <= cc; j++) {
			p.stroke(withAlpha(getColor(ic + dc * j), 240))
			nline(bb + j * sx, bb, bb + j * sx, p.height - bb)
		}

		p.noStroke()
		const span = p.min(p.width, p.height)
		for (let i = 0; i < 10; i++) {
			p.fill(getRandomColor(p, colors))
			circle(
				p.width * p.random(0.25, 0.75),
				p.height * p.random(0.25, 0.75),
				span * p.random(0.05, 0.5),
			)
		}
		p.blendMode(p.BLEND)
	}

	const withAlpha = (col: p5.Color, alpha: number): p5.Color =>
		p.color(p.red(col), p.green(col), p.blue(col), alpha)

	// Disc as a fan of triangles, every point pushed by the noise field
	const circle = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const cc = p.floor(p.max(8, (r / unit) * p.PI))
		const da = p.TAU / cc
		const c = desform(x, y)
		let prev: [number, number] = [0, 0]
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i <= cc; i++) {
			const p1 = desform(x + p.cos(da * i) * r, y + p.sin(da * i) * r)
			if (i > 0) {
				p.vertex(p1[0], p1[1])
				p.vertex(prev[0], prev[1])
				p.vertex(c[0], c[1])
			}
			prev = p1
		}
		p.endShape()
	}

	const nline = (x1: number, y1: number, x2: number, y2: number): void => {
		const cc = p.floor(p.dist(x1, y1, x2, y2) / unit)
		p.beginShape()
		for (let i = 0; i < cc; i++) {
			const v = p.map(i, 0, cc - 1, 0, 1)
			const pt = desform(p.lerp(x1, x2, v), p.lerp(y1, y2, v))
			p.vertex(pt[0], pt[1])
		}
		p.endShape()
	}

	const desform = (x: number, y: number): [number, number] => {
		const ux = x / unit
		const uy = y / unit
		const ang =
			simplexNoise(desAng + ux * detAng, desAng + uy * detAng) * p.TAU * 3
		const des =
			simplexNoise(desDes + ux * detDes, desDes + uy * detDes) * 30 * unit
		return [x + p.cos(ang) * des, y + p.sin(ang) * des]
	}

	// Maps v in [0, 1) across the whole palette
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

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "repasador",
	})
}

new p5(sketch)
