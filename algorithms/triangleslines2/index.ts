import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// A hexagon of triangles, recursively split, each shaded toward a random inner point
// with per-vertex alpha: drawn in WEBGL as one batch of colored triangles.

type Tri = { x: number; y: number; s: number; r: number; a: number }

const makeTri = (x: number, y: number, s: number, a: number): Tri => ({
	x,
	y,
	s,
	a,
	r: s * 0.5,
})

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const getColor = (value: number): p5.Color => {
		const v = value % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}

	const subdivide = (t: Tri): Tri[] => {
		const result = [makeTri(t.x, t.y, t.s * 0.5, (t.a + p.PI) % p.TWO_PI)]
		const da = p.TWO_PI / 3
		const mr = t.r * 0.5
		for (let i = 0; i < 3; i++) {
			const ang = (da * i + t.a) % p.TWO_PI
			result.push(
				makeTri(t.x + p.cos(ang) * mr, t.y + p.sin(ang) * mr, t.r, t.a),
			)
		}
		return result
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(240)

		// The original is 960 x 960: the hexagon is sized on the long side
		const size = p.max(p.width, p.height)
		const unit = size / 960
		p.push()
		p.translate(p.random(-50, 50) * unit, p.random(-50, 50) * unit)
		p.rotate(p.random(p.TWO_PI))

		let tris: Tri[] = []
		const ss = size * p.random(1.8, 2.4)
		for (let k = 0; k < 6; k++) {
			const da = p.TWO_PI / 6
			const ang = da * k - p.PI / 6
			const rr = ss * 0.25
			tris.push(
				makeTri(p.cos(ang) * rr, p.sin(ang) * rr, ss * 0.5, da * (k + 0.5)),
			)
		}

		const sub = p.floor(p.random(1, p.random(10000)))
		for (let k = 0; k < sub; k++) {
			const ind = p.floor(p.random(tris.length * p.random(1)))
			const aux = subdivide(tris[ind])
			tris = tris.concat(aux)
			tris.splice(ind, 1)
		}

		const da = p.TWO_PI / 3
		p.noStroke()
		p.beginShape(p.TRIANGLES)
		for (const t of tris) {
			getColor(p.random(colors.length))
			p.fill(rcol())
			for (let i = 0; i < 3; i++) {
				const ang = da * i + t.a
				p.vertex(t.x + p.cos(ang) * t.r, t.y + p.sin(ang) * t.r)
			}

			const a = p.random(p.TWO_PI)
			let r = t.r * p.random(1)
			r *= p.map(
				p.abs(((a + t.a) % (p.TWO_PI / 3)) - p.PI / 3),
				0,
				p.PI / 3,
				0.8,
				0.4,
			)
			const cx = t.x + p.cos(a) * r
			const cy = t.y + p.sin(a) * r
			for (let i = 0; i < 3; i++) {
				const ang = t.a + da * i
				const x1 = t.x + p.cos(ang) * t.r
				const x2 = t.x + p.cos(ang + da) * t.r
				const y1 = t.y + p.sin(ang) * t.r
				const y2 = t.y + p.sin(ang + da) * t.r
				const val = p.map(
					p.abs(p.atan2(cy - (y2 + y1) * 0.5, cx - (x2 + x1) * 0.5) - p.PI),
					0,
					p.PI,
					0,
					70,
				)
				p.fill(0, val * 0.5)
				p.vertex(cx, cy)
				p.fill(0, val * 0.8)
				p.vertex(x1, y1)
				p.fill(0, val)
				p.vertex(x2, y2)
			}
		}
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "triangleslines2",
	})
}

new p5(sketch)
