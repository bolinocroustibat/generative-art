import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }
type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for the per-vertex color gradients of the original P2D renderer
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): Rgb => {
		const n = colors.length
		const v = value % n
		const c1 = colors[p.floor(v % n)]
		const c2 = colors[p.floor((v + 1) % n)]
		const m = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * m,
			c1[1] + (c2[1] - c1[1]) * m,
			c1[2] + (c2[2] - c1[2]) * m,
		]
	}

	const mid = (a: Point, b: Point): Point => ({
		x: (a.x + b.x) * 0.5,
		y: (a.y + b.y) * 0.5,
	})

	const subdivide = (points: Point[]): Point[][] => {
		const aux: Point[][] = []
		if (points.length === 4) {
			// A quad splits along a diagonal
			const des = p.floor(p.random(2))
			aux.push([points[des], points[1 + des], points[2 + des]])
			aux.push([points[des], points[(3 + des) % 4], points[2 + des]])
		}
		if (points.length === 3) {
			let ind1 = 0
			let ind2 = 1
			let ind3 = 2
			const d1 = p.dist(points[0].x, points[0].y, points[1].x, points[1].y)
			const d2 = p.dist(points[1].x, points[1].y, points[2].x, points[2].y)
			const d3 = p.dist(points[2].x, points[2].y, points[1].x, points[1].y)
			if (d2 >= d1 && d1 >= d3) {
				ind3 = 1
				ind1 = 2
				ind2 = 0
			} else if (d3 >= d1 && d3 >= d2) {
				ind2 = 2
				ind3 = 0
				ind1 = 1
			}
			const cen = mid(points[ind1], points[ind2])
			// The original's other branch never runs (random(1) < 0.0), its random call does
			p.random(1)
			const c1 = mid(points[ind1], points[ind3])
			const c2 = mid(points[ind3], points[ind2])
			aux.push([c1, c2, points[ind2], cen])
			aux.push([c1, c2, points[ind3]])
			aux.push([c1, cen, points[ind1]])
		}
		return aux
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background("#0217B2")

		// The original is 720 x 720
		const unit = p.min(p.width, p.height) / 720

		// The faint diamond grid
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		const ss = (720 * unit) / 64
		const r = 4 * unit * 0.5
		p.noStroke()
		p.fill(255, 20)
		p.beginShape(p.TRIANGLES)
		for (let j = 0; j * ss <= p.height; j++) {
			for (let i = 0; i * ss <= p.width; i++) {
				const x = i * ss
				const y = j * ss
				p.vertex(x - r, y)
				p.vertex(x, y - r)
				p.vertex(x + r, y)
				p.vertex(x - r, y)
				p.vertex(x + r, y)
				p.vertex(x, y + r)
			}
		}
		p.endShape()
		p.pop()

		const diag = p.dist(0, 0, p.width / 2, p.height / 2)
		const dd = p.sqrt(diag * diag + diag * diag)
		let forms: Point[][] = [
			[
				{ x: dd, y: 0 },
				{ x: 0, y: dd },
				{ x: -dd, y: 0 },
				{ x: 0, y: -dd },
			],
		]

		const sub = p.floor(p.random(3000) * p.random(1))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(forms.length * p.random(1)))
			const children = subdivide(forms[ind])
			forms = forms.concat(children)
			forms.splice(ind, 1)
		}

		// Fills in one batch: a gradient polygon, then a faint black veil per form
		p.noStroke()
		p.beginShape(p.TRIANGLES)
		for (const form of forms) {
			// fill(getColor(random(colors.length)), 80) in the original, replaced per vertex
			p.random(colors.length)
			const gradient = form.map((): Rgb => getColor(p.random(colors.length)))
			const veil = form.map((): number => p.random(10))
			for (let k = 1; k < form.length - 1; k++) {
				for (const v of [0, k, k + 1]) {
					p.fill(...gradient[v])
					p.vertex(form[v].x, form[v].y)
				}
			}
			for (let k = 1; k < form.length - 1; k++) {
				for (const v of [0, k, k + 1]) {
					p.fill(0, 0, 0, veil[v])
					p.vertex(form[v].x, form[v].y)
				}
			}
		}
		p.endShape()

		// Outlines, stroked by both shapes of each form in the original
		p.noFill()
		p.stroke(255, 20)
		p.strokeWeight(unit)
		for (let pass = 0; pass < 2; pass++) {
			p.beginShape(p.LINES)
			for (const form of forms) {
				for (let k = 0; k < form.length; k++) {
					const a = form[k]
					const b = form[(k + 1) % form.length]
					p.vertex(a.x, a.y)
					p.vertex(b.x, b.y)
				}
			}
			p.endShape()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "subsbusbu",
	})
}

new p5(sketch)
