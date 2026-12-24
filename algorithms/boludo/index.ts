import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
	triangulatePoints,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

type Point = { x: number; y: number; z: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	const width = SPACE
	const height = SPACE

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		// Flat layers drawn in order, without depth testing
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const withAlpha = (c: string, alpha: number): p5.Color => {
		const col = p.color(c)
		col.setAlpha(alpha)
		return col
	}

	const getColor = (v: number): p5.Color => {
		const value = Math.abs(v) % colors.length
		const c1 = p.color(colors[Math.trunc(value) % colors.length])
		const c2 = p.color(colors[Math.trunc(value + 1) % colors.length])
		return p.lerpColor(c1, c2, (value % 1) ** 0.5)
	}

	// Vertical two-color band from y1 to y2
	const band = (
		y1: number,
		y2: number,
		top: string,
		bottom: string,
		a1: number,
		a2: number,
	): void => {
		p.beginShape()
		p.fill(withAlpha(top, a1))
		p.vertex(0, y1)
		p.vertex(width, y1)
		p.fill(withAlpha(bottom, a2))
		p.vertex(width, y2)
		p.vertex(0, y2)
		p.endShape(p.CLOSE)
	}

	// Sky, ground, outlined squares and a sparse triangulation
	const grid = (gridSize: number): void => {
		const back = rcol()
		p.background(back)
		const hor = gridSize * 5

		p.noStroke()
		p.fill(rcol())
		p.rectMode(p.CORNER)
		p.rect(0, hor, width, height - hor)

		const points: { x: number; y: number }[] = []
		p.blendMode(p.ADD)
		p.noFill()
		for (let i = 0; i < 60; i++) {
			let x = p.random(width)
			let y = p.random(height)
			const s = gridSize * Math.trunc(p.random(12))
			x -= x % gridSize
			y -= y % gridSize
			p.stroke(withAlpha(rcol(), 60))
			p.noFill()
			p.rect(x, y, s, s)
			p.noStroke()
			p.noFill()
			if (p.random(1) < 0.3) {
				p.fill(withAlpha(rcol(), 10))
				p.rect(x, y, s, s)
			}
			p.fill(withAlpha(rcol(), 180))
			if (p.random(1) < 0.1) p.rect(x, y, s * 0.01, s * 0.01)
			const ss = s * 0.04
			const cx = x + s * 0.5
			const cy = y + s * 0.5
			p.rect(cx - ss * 0.5, cy - ss * 0.5, ss, ss)
			points.push({ x: cx, y: cy })
		}

		p.noFill()
		p.stroke(255, 40)
		for (const [a, b, c] of triangulatePoints(points)) {
			if (p.random(1) < 0.8) continue
			p.triangle(a.x, a.y, b.x, b.y, c.x, c.y)
		}
		p.noStroke()
		p.blendMode(p.BLEND)

		band(0, hor, rcol(), rcol(), 80, 0)
		p.beginShape()
		p.fill(255, 20)
		p.vertex(width, hor)
		p.vertex(0, hor)
		p.fill(255, 0)
		p.vertex(0, height)
		p.vertex(width, height)
		p.endShape(p.CLOSE)

		for (let i = 0; i < height; i += gridSize * 2) {
			const y1 = i
			const y2 = i + gridSize * p.random(1)
			band(y1, y2, "#ffffff", "#ffffff", p.random(12) * p.random(1), 0)
		}

		let col = rcol()
		p.rectMode(p.CENTER)
		p.fill(withAlpha(col, 90))
		while (back === col && colors.length > 1) col = rcol()
		for (let j = 10; j <= height; j += 10) {
			for (let i = 10; i <= width; i += 10) {
				p.rect(i, j, 1, 1)
			}
		}

		for (let i = 0; i < 1000; i++) {
			let x = p.random(width)
			let y = p.random(height)
			x -= x % (gridSize * 0.5)
			y -= y % (gridSize * 0.5)
			p.noStroke()
			p.fill(255, p.random(20, 70))
			p.rect(x, y, 2, 2)

			if (p.random(1) < 0.01) {
				p.noStroke()
				p.fill(255, 40)
				p.ellipse(x, y, gridSize * 0.2, gridSize * 0.2)
				p.fill(withAlpha(rcol(), 40))
				p.ellipse(x, y, gridSize, gridSize)
				for (let k = 0; k < 5; k++) {
					p.stroke(255, 60 - 10 * k)
					p.line(x, y + k, x, y + k + 6)
				}
			}
		}
	}

	// Balloons with a highlight and a string
	const globos = (): void => {
		const det = p.random(0.002, 0.004) * p.random(0.08, 0.1) * 5
		const points: Point[] = []
		for (let i = 0; i < 1500; i++) {
			const pt: Point = { x: p.random(width), y: p.random(height), z: 0 }
			let noise = simplexNoise(pt.x * det, pt.y * det, seed)
			noise = p.constrain(noise * 3.5 - 1.9, 0, 1)
			pt.z = noise ** 1.2 * 40

			let add = true
			for (const o of points) {
				if (p.dist(pt.x, pt.y, o.x, o.y) < (pt.z + o.z) * 1.1) {
					add = false
					break
				}
			}
			if (add) points.push(pt)

			p.noStroke()
			p.fill(rcol())
			p.ellipse(pt.x, pt.y, pt.z, pt.z * 1.1)
			p.fill(255, 40)
			p.ellipse(pt.x + pt.z * 0.2, pt.y - pt.z * 0.2, pt.z * 0.2, pt.z * 0.2)

			let lx = pt.x - pt.z * 0.3
			let ly = pt.y + pt.z * 0.4
			p.noiseDetail(2)
			let ang = p.PI * p.random(0.6, 0.75)
			ang += p.random(-0.1, 0.1) * p.random(0.1) * p.random(1)
			p.stroke(rcol())
			p.noFill()
			p.beginShape()
			const lar = pt.z
			const desA = p.random(10)
			const detA = lar * p.random(0.006, 0.01) * 0.08
			for (let k = 0; k < lar; k++) {
				const noi = simplexNoise(desA + lx * detA, desA + ly * detA) - 0.5
				const a = ang + noi * p.PI * 0.2
				lx += p.cos(a)
				ly += p.sin(a)
				p.vertex(lx, ly)
			}
			p.endShape()
			p.noStroke()
		}
	}

	// Closed noise walk, stretched so its ends meet the given length
	const noiseCir2 = (x1: number, y1: number, s: number, det: number): void => {
		const r = s * 0.5
		const lar = p.TWO_PI * r
		let ix = 0
		let iy = 0
		const des = p.random(1000)
		p.noiseDetail(Math.trunc(p.random(1, 7)), 0.5)
		const points: p5.Vector[] = [p.createVector(ix, iy)]
		for (let k = 0; k < lar; k++) {
			const ang = (p.noise(des + ix * det, des + iy * det) * 2 - 1) * p.PI * 3.8
			ix += p.cos(ang)
			iy += p.sin(ang)
			points.push(p.createVector(ix, iy))
		}
		const first = points[0]
		const last = points[points.length - 1]
		const ang = p.atan2(last.y - first.y, last.x - first.x)
		const dis = first.dist(last)
		for (const v of points) {
			v.rotate(-ang)
			v.mult(lar / dis)
		}
		p.noStroke()
		p.fill(rcol())
		p.beginShape()
		for (const v of points) p.vertex(x1 + v.x, y1 + v.y)
		p.endShape()
	}

	const forms = (cc: number, gridSize: number, dd: number): void => {
		for (let i = 0; i < cc; i++) {
			let x1 = SPACE * p.random(p.random(0.5), p.random(0.5, 1))
			let y1 = SPACE * p.random(p.random(0.5), p.random(0.5, 1))
			x1 -= x1 % gridSize
			y1 -= y1 % gridSize
			if (p.random(1) < 0.5) {
				x1 -= x1 % (gridSize * 2)
				y1 -= y1 % (gridSize * 2)
			}
			x1 += gridSize * 0.5
			y1 += gridSize * 0.5
			const det = 0.001 * p.random(p.random(10)) * dd
			p.noStroke()
			// Keeps the random sequence of the outer shape's unused fill
			rcol()
			noiseCir2(x1, y1, gridSize * p.random(1), det * 4)
		}
	}

	// Pairs of noise walkers joined by colored lines
	const curves = (gridSize: number): void => {
		for (let k = 0; k < 20; k++) {
			let x1 = p.random(width)
			let y1 = p.random(gridSize * 2, height)
			let x2 = p.random(width)
			let y2 = p.random(gridSize * 2, height)
			const cx = (x1 + x2) * 0.5
			x1 = p.lerp(x1, cx, 0.6)
			x2 = p.lerp(x2, cx, 0.6)
			y1 = p.lerp(y1, cx, 0.6)
			y2 = p.lerp(y2, cx, 0.6)
			x1 -= x1 % gridSize
			y1 -= y1 % gridSize
			x2 -= x2 % gridSize
			y2 -= y2 % gridSize

			const ic1 = p.random(colors.length)
			const dc1 = p.random(0.01) * p.random(1)
			p.random(colors.length)
			p.random(0.01) * p.random(1)
			const des1 = p.random(1000)
			const det1 = p.random(0.1) * p.random(1)
			const des2 = p.random(1000)
			const det2 = p.random(0.1) * p.random(1)
			const lar = p.random(500) * p.random(0.2, 1)
			const laps = 4

			p.beginShape(p.LINES)
			for (let i = 0; i < lar; i++) {
				const a1 =
					simplexNoise(des1 + x1 * det1, des1 + y1 * det1) * p.TWO_PI * laps
				x1 += p.cos(a1)
				y1 += p.sin(a1)
				const a2 =
					simplexNoise(des2 + x2 * det2, des2 + y2 * det2) * p.TWO_PI * laps
				x2 += p.cos(a2)
				y2 += p.sin(a2)
				p.stroke(getColor((ic1 + i * dc1) * colors.length))
				p.vertex(x1, y1)
				p.vertex(x2, y2)
			}
			p.endShape()
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const k = p.max(p.width, p.height) / SPACE
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)

		grid(60)
		globos()
		curves(60)

		const cc = Math.trunc(90 * p.random(0.8, 1) * 0.9)
		p.random(8, 10)
		forms(Math.trunc(cc / 1.8), 400 / 4, 3)
		forms(Math.trunc(cc / 2.2), 400 / 4, 3)

		// Small squares, dots and little towns under domes
		const gridSize = 50
		for (let i = 0; i < 80; i++) {
			let x = p.random(SPACE + gridSize)
			let y = p.random(SPACE + gridSize)
			const s = (gridSize / 8) * 2 ** Math.trunc(p.random(2))
			x -= x % gridSize
			y -= y % gridSize
			p.fill(rcol())
			p.rect(x, y, s, s)
			p.fill(rcol())
			const s1 = s * p.random(0.1, 1)
			p.rect(x, y, s1, s1)
		}
		for (let i = 0; i < 20; i++) {
			let x = p.random(SPACE + gridSize)
			let y = p.random(SPACE + gridSize)
			x -= x % gridSize
			y -= y % gridSize
			p.fill(withAlpha(rcol(), 180))
			if (p.random(1) < 0.2) p.ellipse(x, y, gridSize * 2, gridSize * 2)
			p.fill(rcol())
			p.ellipse(x, y, gridSize * 0.5, gridSize * 0.5)
			p.fill(rcol())
			p.ellipse(x, y, gridSize * 0.2, gridSize * 0.2)
		}

		for (let i = 0; i < 8; i++) {
			const x = p.random(SPACE + gridSize)
			let y = p.random(SPACE + gridSize)
			y -= y % (gridSize * 2)
			y += gridSize
			p.noStroke()
			const builds = Math.trunc(p.random(1, 12))
			for (let b = 0; b < builds; b++) {
				let hh = gridSize * p.random(2.08) * 0.5
				let ww = hh * p.random(0.1, 0.5)
				const dx = p.random(-ww, ww) * 2
				let aa = 1 - Math.abs(dx) / (ww * 2)
				aa = 0.3 + aa ** 1.2 * 0.7
				ww *= aa
				hh *= aa
				p.fill(rcol())
				p.rect(x + dx, y - hh * 0.5, ww, hh)
			}
			p.fill(255, 20)
			p.stroke(255, 120)
			p.arc(x, y, gridSize * 2, gridSize * 2.4, p.PI, p.TWO_PI)
		}
		p.noStroke()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "boludo",
	})
}

new p5(sketch)
