import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"
import noiseFrag from "./noiseFrag.frag?raw"

type Point = { x: number; y: number }
type Square = { x: number; y: number; s: number }

// Per-vertex fades and the grain shader need WEBGL. The drawing keeps a top-left origin
// in a space 960 units across the shorter side, scaled to the canvas.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let grain: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		// Fills drawn with it lose alpha along a per-pixel random grain
		grain = p.baseColorShader().modify({
			uniforms: { "float displace": 0 },
			"vec4 getFinalColor": noiseFrag,
		})
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (alpha = 255): p5.Color => {
		const c = p.color(colors[p.floor(p.random(colors.length))])
		c.setAlpha(alpha)
		return c
	}

	const getColor = (value: number, alpha = 255): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		const c = p.lerpColor(c1, c2, (v % 1) ** 2)
		c.setAlpha(alpha)
		return c
	}

	const useGrain = (): void => {
		p.shader(grain)
		grain.setUniform("displace", p.random(100))
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetShader()
		p.resetMatrix()
		p.background(255)
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)
		p.strokeWeight(1)

		const detSize = p.random(0.0003, 0.0006) * 12
		const desSize = p.random(1000)
		p.rectMode(p.CENTER)
		for (let j = 0; j < height; j += 10) {
			for (let i = 0; i < width; i += 10) {
				const noi = p.noise(desSize + i * detSize, desSize + j * detSize)
				let ss = 10 * 2 ** p.floor(p.random(4) * p.random(1) * p.random(1))
				if (noi < 0.5) {
					p.noFill()
					if (p.random(1) < 0.012) p.fill(rcol(120))
					ss *= p.constrain((0.5 - noi) * 10, 0, 1) ** 0.7
					p.stroke(rcol(p.random(120) * p.random(1)))
					p.rect(i, j, ss, ss)
					if (p.random(0.1) < 0.02) {
						p.noStroke()
						p.rect(i, j, ss * 0.25, ss * 0.25)
					}
				} else {
					if (p.random(1) < 0.02) {
						p.fill(rcol(250))
						const ms = p.random(1, 4)
						p.ellipse(i, j, ms, ms)
						if (p.random(1) < 0.2) {
							p.fill(rcol(p.random(100)))
							p.ellipse(i, j, ms * 20, ms * 20)
							p.ellipse(i, j, ms * 12, ms * 12)
						}
					}
					p.noStroke()
					p.fill(rcol(p.random(220) * p.random(1)))
					const sss = p.random(2)
					p.rect(i, j, sss, sss)
				}
			}
		}

		p.noStroke()
		const top = rcol(30)
		const bottom = rcol(30)
		p.beginShape()
		p.fill(top)
		p.vertex(0, 0)
		p.vertex(width, 0)
		p.fill(bottom)
		p.vertex(width, height)
		p.vertex(0, height)
		p.endShape(p.CLOSE)

		const desCol = p.random(1000)
		const detCol = p.random(0.001, 0.002) * 0.1

		const points: Point[] = []
		const squares: Square[] = []
		const sign = (): number => (p.random(1) < 0.5 ? -1 : 1)
		for (let i = 0; i < 10; i++) {
			const x =
				p.random(1) ** 3 *
					width *
					p.random(1) *
					p.random(1) *
					sign() *
					p.random(0.5, 1) +
				width * 0.5
			const y =
				p.random(1) ** 3 *
					height *
					p.random(1) *
					p.random(1) *
					sign() *
					p.random(0.5, 1) +
				height * 0.5
			points.push({ x, y })
		}
		for (let i = 0; i < 16; i++) {
			let x = p.random(40, width - 40)
			let y = p.random(40, height - 40)
			const ss = 10 * p.floor(p.random(2, p.floor(p.random(7))))
			p.random(1)
			if (ss > 0) {
				x -= x % ss
				y -= y % ss
			}
			points.push(
				{ x, y },
				{ x: x + ss, y },
				{ x: x + ss, y: y + ss },
				{ x, y: y + ss },
			)
			if (p.random(1) < 0.2)
				squares.push({ x: x + ss * 0.5, y: y + ss * 0.5, s: ss })
		}
		for (let j = 0; j < points.length; j++) {
			const p1 = points[j]
			for (let i = j + 1; i < points.length; i++) {
				const p2 = points[i]
				if (p.dist(p1.x, p1.y, p2.x, p2.y) < 1) points.splice(i--, 1)
			}
		}

		const tris = triangulatePoints(points)

		// Flow lines from the triangle corners
		const des = p.random(1000)
		const det = p.random(0.0006, 0.001)
		p.noFill()
		for (let k = 0; k < 5; k++) {
			for (const t of tris) {
				let pp = t[0]
				if (p.random(1) >= 0.333) pp = p.random(1) < 0.5 ? t[1] : t[2]
				let xx = pp.x
				let yy = pp.y
				const desAng = p.random(-0.2, 0.2)
				const dd = p.random(40, 60) * 10
				let ic = 0
				const vc = p.random(0.0009)
				p.beginShape()
				for (let j = 0; j < dd; j++) {
					if (j === 0)
						ic = p.noise(
							desCol + xx * detCol * 2,
							desCol + yy * detCol * 2,
							190,
						)
					ic += vc
					const ang = p.noise(des + xx * det, des + yy * det) * p.TWO_PI * 6
					xx += p.cos(ang + desAng)
					yy += p.sin(ang + desAng)
					p.stroke(
						getColor(ic * colors.length * 2, p.map(j / dd, 0, 1, 80, 50)),
					)
					p.vertex(xx, yy)
				}
				p.endShape()
			}
		}

		// Triangle outlines
		const centers: Point[] = []
		p.noFill()
		p.beginShape(p.TRIANGLES)
		for (const [a, b, c] of tris) {
			p.stroke(rcol(p.random(255)))
			centers.push({ x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 })
			p.vertex(a.x, a.y)
			p.vertex(b.x, b.y)
			p.vertex(c.x, c.y)
		}
		p.endShape()

		const ctris = triangulatePoints(centers)
		useGrain()
		const shade = (pt: Point, z: number): p5.Color =>
			getColor(
				p.noise(desCol + pt.x * detCol, desCol + pt.y * detCol, z) *
					colors.length *
					2,
			)
		const fillTriangles = (
			zs: [number, number, number],
			alpha: () => number,
		): void => {
			for (const t of ctris) {
				p.random(100)
				const c1 = shade(t[0], zs[0])
				const c2 = shade(t[0], zs[1])
				const c3 = shade(t[0], zs[2])
				let current = c1
				current.setAlpha(alpha())
				p.fill(current)
				p.vertex(t[0].x, t[0].y)
				if (p.random(1) < 0.2) {
					current = c2
					current.setAlpha(alpha())
					p.fill(current)
				}
				p.vertex(t[1].x, t[1].y)
				if (p.random(1) < 0.2) {
					current = c3
					current.setAlpha(alpha())
					p.fill(current)
				}
				p.vertex(t[2].x, t[2].y)
			}
		}
		p.stroke(255, 190)
		p.beginShape(p.TRIANGLES)
		fillTriangles([520, 402, 120], () => p.random(p.random(120), 250))
		p.endShape()
		p.noStroke()
		p.beginShape(p.TRIANGLES)
		fillTriangles([190, 602, 820], () => p.random(250))
		const sel = p.floor(p.random(3))
		for (const t of ctris) {
			p.random(100)
			for (const v of t) {
				p.fill(0, sel === 0 ? p.random(40) : 0)
				p.vertex(v.x, v.y)
			}
		}
		p.endShape()

		for (const r of squares) {
			useGrain()
			const ms = r.s * 0.5
			shadow(r.x, r.y, ms)
			useGrain()
			p.fill(rcol())
			p.rect(r.x, r.y, r.s, r.s)
			p.fill(rcol())
			p.rect(r.x, r.y, r.s * 0.5, r.s * 0.5)
			p.triangle(r.x - ms, r.y - ms, r.x + ms, r.y - ms, r.x, r.y - ms * 1.5)
		}

		for (const t of ctris) {
			useGrain()
			const ss = p.random(3) * p.random(1)
			p.fill(rcol())
			p.ellipse(t[0].x, t[0].y, ss, ss)
			p.random(colors.length)
			p.random(colors.length)
		}

		p.fill(255)
		for (let i = 0; i < 1000; i++) {
			let x = p.random(width)
			let y = p.random(height)
			x -= x % 20
			y -= y % 20
			p.ellipse(x, y, 2, 2)
		}
		p.resetShader()
	}

	const shadow = (x: number, y: number, s: number): void => {
		const dx = p.random(1) < 0.5 ? 1 : -1
		const dy = -1
		const mirH = p.random(1) < 0.5 ? -1 : 1
		const mirV = p.random(1) < 0.5 ? -1 : 1
		const col = rcol()
		const ms = s * 0.5
		const amp = 20
		p.noStroke()
		p.beginShape()
		col.setAlpha(p.random(200, 250))
		p.fill(col)
		p.vertex(x - ms * dx * mirH, y - ms * dy * mirV)
		p.vertex(x + ms * dx * mirH, y + ms * dy * mirV)
		const clear = p.color(col)
		clear.setAlpha(0)
		p.fill(clear)
		p.vertex(
			x + ms * dx * mirH + ms * amp * mirH,
			y + ms * dy * mirV + ms * amp * mirV,
		)
		p.vertex(
			x - ms * dx * mirH + ms * amp * mirH,
			y - ms * dy * mirV + ms * amp * mirV,
		)
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tristes",
	})
}

new p5(sketch)
