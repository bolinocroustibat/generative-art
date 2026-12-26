import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
const SPACE = 960

type Point = { x: number; y: number }

const sketch = (p: p5) => {
	let seed: number
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0
	// Palette: background, bodies, the other half of the bodies
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		colors = await getColorPalette()
		generate()
	}

	const desform = (x: number, y: number): Point => {
		const ang =
			simplexNoise(desAng + x * detAng, desAng + y * detAng) * p.TWO_PI * 2
		const des = simplexNoise(desDes + x * detDes, desDes + y * detDes) * 50
		return { x: x + p.cos(ang) * des, y: y + p.sin(ang) * des }
	}

	const polar = (c: Point, a: number, r: number): Point => ({
		x: c.x + p.cos(a) * r,
		y: c.y + p.sin(a) * r,
	})

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		desAng = p.random(1000)
		detAng = p.random(0.0008)
		desDes = p.random(1000)
		detDes = p.random(0.006, 0.001) * 0.125

		p.background(colors[0])
		const k = p.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)

		// Three stick figures made of deformed ellipses
		for (let n = 0; n < 3; n++) {
			const tam = SPACE * p.random(0.3, 0.5) * p.random(0.5, 0.6)
			const c1 = {
				x: p.random(SPACE * 0.35, SPACE * 0.65),
				y: p.random(SPACE * 0.6),
			}
			let a = p.random(p.random(0, p.HALF_PI), p.random(p.HALF_PI, p.PI))
			const c2 = polar(c1, a, tam)
			a = p.random(p.PI * 1.2, p.PI * 1.8)
			const cab = polar(c1, a, tam * 0.5)

			const cod1 = polar(c1, p.random(p.PI), tam)
			const cod2 = polar(c1, p.random(p.PI), tam)
			const man1 = polar(cod1, p.random(p.PI), tam)
			const man2 = polar(cod2, p.random(p.PI), tam)
			const rod1 = polar(c2, p.random(p.PI), tam)
			const rod2 = polar(c2, p.random(p.PI), tam)
			const pie1 = polar(rod1, p.random(p.PI), tam)
			const pie2 = polar(rod2, p.random(p.PI), tam)

			p.noStroke()
			p.fill(colors[1 % colors.length])
			if (p.random(1) < 0.5) p.fill(colors[2 % colors.length])
			lineToPoly(c1, cab, 0.6)
			lineToPoly(c1, c2, 0.5)
			lineToPoly(c1, cod1, 0.12)
			lineToPoly(c1, cod2, 0.12)
			lineToPoly(cod1, man1, 0.12)
			lineToPoly(cod2, man2, 0.12)
			lineToPoly(rod1, c2, 0.12)
			lineToPoly(rod2, c2, 0.12)
			lineToPoly(rod1, pie1, 0.12)
			lineToPoly(rod2, pie2, 0.12)
		}
		p.pop()
	}

	// An ellipse spanning p1 to p2, deformed in its own frame
	const lineToPoly = (p1: Point, p2: Point, h: number): void => {
		const cx = (p1.x + p2.x) * 0.5
		const cy = (p1.y + p2.y) * 0.5
		const size = p.dist(p1.x, p1.y, p2.x, p2.y)
		const rot = p.atan2(p2.y - p1.y, p2.x - p1.x)
		const start = p.random(p.TWO_PI)
		const count = 11
		const da = p.TWO_PI / count
		const mw = size * 0.5
		const mh = size * h * 0.5
		const cr = p.cos(rot)
		const sr = p.sin(rot)
		p.beginShape()
		for (let i = 0; i < count; i++) {
			const lx = p.cos(start + da * i) * mw
			const ly = p.sin(start + da * i) * mh
			const q = desform(lx, ly)
			p.vertex(q.x * cr - q.y * sr + cx, q.x * sr + q.y * cr + cy)
		}
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cuerpos",
	})
}

new p5(sketch)
