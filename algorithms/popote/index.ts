import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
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
		// WEBGL for the triangle fans of Processing's P2D
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const withAlpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	const generate = (): void => {
		// The background is picked before seeding, like the original
		const back = rcol()

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(back)

		p.push()
		p.translate(-p.width / 2, -p.height / 2)

		unit = p.min(p.width, p.height) / 960
		desAng = p.random(1000)
		detAng = p.random(0.002, 0.01)
		desDes = p.random(1000)
		detDes = p.random(0.002, 0.01)

		p.noiseDetail(2, 0.5)

		p.noStroke()

		for (let i = 0; i < 30; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.max(p.width, p.height) * p.random(1) * p.random(1)
			// Each fill(...) of the original is overridden inside circle()
			rcol()
			p.random(120, 255)
			circle(x, y, s)
			rcol()
			circle(x, y, s * 0.9)
			rcol()
			circle(x, y, s * 0.4)
			p.stroke(withAlpha(rcol(), 20))
			aro(x, y, s * 0.6)
		}
		p.pop()
	}

	const desform = (x: number, y: number): Vec => {
		const nx = x / unit
		const ny = y / unit
		const ang = p.noise(desAng + nx * detAng, desAng + ny * detAng) * p.TAU * 2
		const des = p.noise(desDes + nx * detDes, desDes + ny * detDes) * 80 * unit
		return { x: x + p.cos(ang) * des, y: y + p.sin(ang) * des }
	}

	// A deformed disc as a triangle fan, in one palette color at alpha 240
	const circle = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const cc = p.floor(p.max(8, (r / unit) * p.PI))
		const da = p.TAU / cc
		rcol()
		const col = withAlpha(rcol(), 240)
		const c = desform(x, y)
		let prev: Vec = { x: 0, y: 0 }
		p.fill(col)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i <= cc; i++) {
			const p1 = desform(x + p.cos(da * i) * r, y + p.sin(da * i) * r)
			if (i > 0) {
				p.vertex(p1.x, p1.y)
				p.vertex(prev.x, prev.y)
				p.vertex(c.x, c.y)
			}
			prev = p1
		}
		p.endShape()
	}

	// The original QUAD_STRIP repeats the points of one ring, so only its
	// outline shows: a faint deformed ring stroked with the current stroke.
	const aro = (x: number, y: number, s1: number): void => {
		const r1 = s1 * 0.5
		const cc = p.floor(p.max(8, (r1 / unit) * p.PI))
		const da = p.TAU / cc
		rcol()
		rcol()
		desform(x, y)
		p.noFill()
		p.beginShape()
		for (let i = 0; i <= cc; i++) {
			const a1 = desform(x + p.cos(da * i) * r1, y + p.sin(da * i) * r1)
			p.vertex(a1.x, a1.y)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "popote",
	})
}

new p5(sketch)
