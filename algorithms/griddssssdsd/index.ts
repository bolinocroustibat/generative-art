import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }
type Quad = [Point, Point, Point, Point]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = value % n
		const c1 = p.color(colors[p.floor(v % n)])
		const c2 = p.color(colors[p.floor((v + 1) % n)])
		return p.lerpColor(c1, c2, v % 1)
	}

	// Bilinear point inside the quad
	const getPoint = (q: Quad, sw: number, sh: number): Point => {
		const [p1, p2, p3, p4] = q
		const x1 = p.lerp(p1.x, p2.x, sw)
		const x2 = p.lerp(p4.x, p3.x, sw)
		const y1 = p.lerp(p1.y, p2.y, sw)
		const y2 = p.lerp(p4.y, p3.y, sw)
		return { x: p.lerp(x1, x2, sh), y: p.lerp(y1, y2, sh) }
	}

	const subdivide = (q: Quad, sw: number, sh: number): Quad[] => {
		const g = (a: number, b: number): Point => getPoint(q, a, b)
		const aux: Quad[] = []
		if (p.random(1) < 0.8) aux.push([g(0, 0), g(sw, 0), g(sw, sh), g(0, sh)])
		if (p.random(1) < 0.8) aux.push([g(sw, sh), g(1, sh), g(1, 1), g(sw, 1)])
		if (p.random(1) < 0.8) aux.push([g(0, sh), g(sw, sh), g(sw, 1), g(0, 1)])
		if (p.random(1) < 0.8) aux.push([g(sw, 0), g(1, 0), g(1, sh), g(sw, sh)])
		return aux
	}

	const show = (q: Quad): void => {
		// rndcol in the original, always false
		p.random(1)

		p.strokeWeight(p.random(3) * unit)
		p.stroke(rcol())
		const sub = p.floor(p.random(2, 10))

		if (p.random(1) < 0.4) {
			for (let j = 0; j <= sub; j++) {
				for (let i = 0; i <= sub; i++) {
					const pt = getPoint(q, i / sub, j / sub)
					p.point(pt.x, pt.y)
				}
			}
		} else {
			const str = p.random(1) < 0.8
			if (str) p.noFill()
			else {
				p.fill(rcol())
				p.noStroke()
			}
			const mc = p.floor(p.random(2))
			for (let j = 0; j < sub; j++) {
				for (let i = 0; i < sub; i++) {
					if ((i + j) % 2 !== mc && !str) continue
					const p1 = getPoint(q, i / sub, j / sub)
					const p2 = getPoint(q, (i + 1) / sub, j / sub)
					const p3 = getPoint(q, (i + 1) / sub, (j + 1) / sub)
					const p4 = getPoint(q, i / sub, (j + 1) / sub)
					p.quad(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y, p4.x, p4.y)
				}
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		p.background(getColor(p.random(8)))
		p.push()
		p.translate(p.width / 2, p.height / 2)
		// The original is 960 x 960
		const size = p.min(p.width, p.height)
		unit = size / 960

		for (let k = 0; k < 6; k++) {
			const ss = size * p.random(0.4, 0.75)
			const p1 = { x: p.random(-ss, 0), y: p.random(-ss, 0) }
			const p2 = { x: p.random(0, ss), y: p.random(-ss, 0) }
			const p3 = { x: p.random(0, ss), y: p.random(0, ss) }
			const p4 = { x: p.random(-ss, 0), y: p.random(0, ss) }

			const quads: Quad[] = [[p1, p2, p3, p4]]
			for (let i = 0; i < 6; i++) {
				// The original reads an empty list when every child was dropped
				if (quads.length === 0) break
				const ind = p.floor(p.random(quads.length))
				quads.push(
					...subdivide(quads[ind], p.random(0.1, 0.9), p.random(0.1, 0.9)),
				)
				quads.splice(ind, 1)
			}

			for (const q of quads) {
				p.noStroke()
				p.fill(rcol())
				show(q)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "griddssssdsd",
	})
}

new p5(sketch)
