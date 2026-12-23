import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for Processing's per-vertex fills
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// The canvas is split 1000 times into quads; each one is outlined, shaded on one
	// corner and casts a faint shadow from a pulled-out corner
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.background(rcol())
		// The original was 960 x 960
		const unit = p.min(p.width, p.height) / 960
		p.strokeWeight(unit)

		const forms: Point[][] = [
			[
				{ x: 0, y: 0 },
				{ x: p.width, y: 0 },
				{ x: p.width, y: p.height },
				{ x: 0, y: p.height },
			],
		]
		for (let i = 0; i < 1000; i++) {
			const index = p.floor(p.random(forms.length))
			const [kept, split] = subdivide(forms[index])
			forms[index] = kept
			forms.push(split)
		}

		for (const form of forms) show(form)
		p.pop()
	}

	const center = (vertices: Point[]): Point => {
		let x = 0
		let y = 0
		for (const v of vertices) {
			x += v.x
			y += v.y
		}
		return { x: x / vertices.length, y: y / vertices.length }
	}

	const size = (vertices: Point[]): number => {
		const cen = center(vertices)
		let s = 0
		for (const v of vertices) s += Math.hypot(v.x - cen.x, v.y - cen.y)
		return s / (vertices.length * 0.5)
	}

	const show = (vertices: Point[]): void => {
		const sel = p.floor(p.random(vertices.length))
		p.noStroke()
		p.fill(0, 16)
		p.beginShape()
		const s = size(vertices)
		for (let i = 0; i < vertices.length; i++) {
			const v = vertices[i]
			if (i === sel) {
				const cen = center(vertices)
				const dd = p.random(s) * p.random(0.1) * p.random(1)
				const ang = Math.atan2(v.y - cen.y, v.x - cen.x)
				p.vertex(v.x + Math.cos(ang) * dd, v.y + Math.sin(ang) * dd)
			} else {
				p.vertex(v.x, v.y)
			}
		}
		p.endShape(p.CLOSE)

		const col = getColor(p.random(colors.length))
		const shade = p.lerpColor(col, p.color(0), 0.08)
		p.stroke(0, 220)
		p.beginShape()
		for (let i = 0; i < vertices.length; i++) {
			p.fill(i === sel ? shade : col)
			p.vertex(vertices[i].x, vertices[i].y)
		}
		p.endShape(p.CLOSE)
	}

	// Cuts the quad across two opposite edges: returns the remaining half and the new one
	const subdivide = (vertex: Point[]): [Point[], Point[]] => {
		const lerpPoint = (a: Point, b: Point): Point => ({
			x: p.lerp(a.x, b.x, p.random(0.1, 0.9)),
			y: p.lerp(a.y, b.y, p.random(0.1, 0.9)),
		})
		if (p.random(1) < 0.5) {
			const n1 = lerpPoint(vertex[0], vertex[1])
			const n2 = lerpPoint(vertex[2], vertex[3])
			return [
				[vertex[1], n1, n2, vertex[2]],
				[vertex[0], n1, n2, vertex[3]],
			]
		}
		const n1 = lerpPoint(vertex[1], vertex[2])
		const n2 = lerpPoint(vertex[3], vertex[0])
		return [
			[vertex[2], n1, n2, vertex[3]],
			[vertex[1], n1, n2, vertex[0]],
		]
	}

	const rcol = (): p5.Color => {
		return p.color(colors[p.floor(p.random(colors.length))])
	}

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pajaritos",
	})
}

new p5(sketch)
