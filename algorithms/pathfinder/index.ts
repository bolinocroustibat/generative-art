import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { triangulate } from "./triangulate.ts"

// The Processing sketch was 960 px square
const BASE = 960

type Box = { x: number; y: number; z: number; w: number; h: number; d: number }

type Point3 = { x: number; y: number; z: number }

// Catmull-Rom point, same as Processing's curvePoint with curveTightness(0)
const curvePoint = (
	a: number,
	b: number,
	c: number,
	d: number,
	t: number,
): number => {
	const t2 = t * t
	const t3 = t2 * t
	return (
		0.5 *
		(2 * b +
			(-a + c) * t +
			(2 * a - 5 * b + 4 * c - d) * t2 +
			(-a + 3 * b - 3 * c + d) * t3)
	)
}

// Icosahedron of radius 1, as in the sketch's Icosahedron class without subdivision
const X = 0.5257311121191336
const Z = 0.8506508083520399
const ICO_VERTICES: [number, number, number][] = [
	[-X, 0, Z],
	[X, 0, Z],
	[-X, 0, -Z],
	[X, 0, -Z],
	[0, Z, X],
	[0, Z, -X],
	[0, -Z, X],
	[0, -Z, -X],
	[Z, X, 0],
	[-Z, X, 0],
	[Z, -X, 0],
	[-Z, -X, 0],
]
const ICO_FACES: [number, number, number][] = [
	[0, 4, 1],
	[0, 9, 4],
	[9, 5, 4],
	[4, 5, 8],
	[4, 8, 1],
	[8, 10, 1],
	[8, 3, 10],
	[5, 3, 8],
	[5, 2, 3],
	[2, 7, 3],
	[7, 10, 3],
	[7, 6, 10],
	[7, 11, 6],
	[11, 0, 6],
	[0, 1, 6],
	[6, 1, 10],
	[9, 0, 11],
	[9, 11, 2],
	[9, 2, 5],
	[7, 2, 11],
]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let W = BASE
	let H = BASE
	let farolColor: string
	let sandColor: string
	let barcos: Point3[] = []
	let ico: p5.Geometry

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		ico = p.buildGeometry(() => {
			p.beginShape(p.TRIANGLES)
			for (const face of ICO_FACES) {
				for (const index of face) {
					const [x, y, z] = ICO_VERTICES[index]
					p.vertex(x, y, z)
				}
			}
			p.endShape()
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const withAlpha = (c: string, alpha: number): p5.Color => {
		const out = p.color(c)
		out.setAlpha(alpha)
		return out
	}

	// Same as the sketch's getColor: the value wraps over the whole palette
	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % 1
		const n = colors.length
		const ind1 = p.floor(v * n) % n
		const ind2 = (p.floor(v * n) + 1) % n
		return p.lerpColor(
			p.color(colors[ind1]),
			p.color(colors[ind2]),
			(v * n) % 1,
		)
	}

	// A different color than the one given, when the palette allows it
	const otherColor = (from: string, avoid: string): string => {
		let col = from
		for (let k = 0; k < 100 && col === avoid; k++) col = rcol()
		return col
	}

	const curve = (
		x1: number,
		y1: number,
		z1: number,
		x2: number,
		y2: number,
		z2: number,
		x3: number,
		y3: number,
		z3: number,
		x4: number,
		y4: number,
		z4: number,
	): void => {
		const detail = 20
		p.beginShape()
		for (let i = 0; i <= detail; i++) {
			const t = i / detail
			p.vertex(
				curvePoint(x1, x2, x3, x4, t),
				curvePoint(y1, y2, y3, y4, t),
				curvePoint(z1, z2, z3, z4, t),
			)
		}
		p.endShape()
	}

	const box = (w: number, h?: number, d?: number): void => {
		p.box(Math.abs(w), Math.abs(h ?? w), Math.abs(d ?? w))
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noLights()
		p.blendMode(p.BLEND)
		p.background(rcol())

		const unit = p.min(p.width, p.height) / BASE
		W = p.width / unit
		H = p.height / unit

		// Processing's default perspective camera for the backdrop
		const fov = p.PI / 3
		const eyeZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, eyeZ / 10, eyeZ * 10)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)

		const gl = p.drawingContext as WebGL2RenderingContext
		p.push()
		p.scale(unit)
		p.translate(-W / 2, -H / 2)
		gl.depthMask(false)
		back()
		gl.depthMask(true)
		p.pop()

		// Isometric view of the city
		p.ortho(
			-p.width / 2,
			p.width / 2,
			-p.height / 2,
			p.height / 2,
			eyeZ / 10,
			eyeZ * 10,
		)
		p.push()
		p.scale(unit)
		draw2()
		p.pop()
	}

	// Backdrop: twisting tubes of boxes, flow lines and a gradient glow
	const back = (): void => {
		p.noStroke()
		for (let j = 0; j < 40; j++) {
			const ic = p.random(colors.length)
			const dc = p.random(0.1)
			let ss = p.random(200)
			const as = p.random(0.99, 1.01)
			p.push()
			p.translate(p.random(W), p.random(H), 0)
			for (let i = 0; i < 200; i++) {
				ss *= as
				p.fill(getColor(ic + dc * i))
				box(ss)
				p.translate(0, 0, -ss)
				p.rotateX(p.random(-0.1, 0.1))
				p.rotateY(p.random(-0.1, 0.1))
				p.rotateZ(p.random(-0.1, 0.1))
			}
			p.pop()
		}

		const det = p.random(0.002, 0.005)
		const des = p.random(1000)
		p.noFill()
		p.beginShape(p.LINES)
		const count = p.round((8000 * W * H) / (BASE * BASE))
		for (let i = 0; i < count; i++) {
			let x = p.random(W)
			let y = p.random(H)
			p.stroke(withAlpha(rcol(), p.random(20, 100)))
			for (let j = 0; j < 8; j++) {
				const ang = p.noise(des + x * det, des + y * det) * p.TAU * 4
				const nx = x + p.cos(ang)
				const ny = y + p.sin(ang)
				if (j < 7) {
					p.vertex(x, y)
					p.vertex(nx, ny)
				}
				x = nx
				y = ny
			}
		}
		p.endShape()

		p.blendMode(p.ADD)
		p.noStroke()
		const top = withAlpha(rcol(), p.random(40))
		const bottom = withAlpha(rcol(), p.random(40))
		p.beginShape(p.TRIANGLES)
		p.fill(top)
		p.vertex(0, 0)
		p.vertex(W, 0)
		p.fill(bottom)
		p.vertex(W, H)
		p.fill(top)
		p.vertex(0, 0)
		p.fill(bottom)
		p.vertex(W, H)
		p.vertex(0, H)
		p.endShape()
		p.blendMode(p.BLEND)
	}

	const draw2 = (): void => {
		p.ambientLight(50, 50, 50)
		p.directionalLight(10, 20, 30, 0, -0.5, -1)
		p.directionalLight(240, 200, 200, -0.8, 0.5, -1)
		p.specularColor(0, 0, 0)

		// Processing's translate(width * 0.5, height * 0.55, -2000), from a centered origin
		p.translate(0, H * 0.05, -2000)
		p.rotateX(p.HALF_PI * 0.5)
		p.rotateZ(p.HALF_PI * 0.5)

		const det = p.random(0.004)
		const des = p.random(10000)

		p.rectMode(p.CENTER)
		const cc = p.floor(p.random(20, 32) * 0.5)
		const size = BASE * 0.68
		const ss = size / cc

		// Confetti on the water
		p.push()
		p.translate(0, 0, 0.4)
		for (let i = 0; i < 1000; i++) {
			const x = p.random(-W, W)
			const y = p.random(-H, H)
			const s = p.random(6)
			p.noStroke()
			p.fill(rcol())
			p.ellipse(x, y, s, s)
		}
		p.pop()

		drawBarcos()

		// Water grid
		p.stroke(0, 20)
		for (let i = 0; i < cc * 4; i++) {
			const x = (i * 0.5 - cc) * ss
			p.line(x, -H, x, H)
			const y = (i * 0.5 - cc) * ss
			p.line(-W, y, W, y)
		}

		// Poles with colored caps rising from the water, lower near the boats
		p.push()
		p.translate(0, 0, 0.2)
		for (let j = 0; j < cc * 4; j++) {
			for (let i = 0; i < cc * 4; i++) {
				if (i > cc - 1 && i <= cc * 3 && j > cc - 1 && j <= cc * 3) continue
				const x = (i * 0.5 - cc) * ss
				const y = (j * 0.5 - cc) * ss
				let s = p.pow(
					p.max(0, p.noise(des + x * det, des + y * det) * 1.8 - 0.8),
					1.2,
				)
				let n = 1
				for (const b of barcos) {
					const dis = p.pow(
						p.constrain(p.dist(x, y, b.x, b.y) / (b.z * 0.7), 0, 1),
						3,
					)
					if (n > dis) n = dis
				}
				s *= n * 0.4

				p.line(x, y, 0, x, y, s * ss)
				p.fill(255)
				p.rect(x, y, ss * 0.08, ss * 0.08)

				if (s <= 0) continue
				p.push()
				p.translate(0, 0, s * ss * 0.9)
				p.fill(0)
				p.ellipse(x, y, s * ss * 0.6, s * ss * 0.6)
				p.fill(rcol())
				p.ellipse(x, y, s * ss * 0.55, s * ss * 0.55)
				p.pop()
			}
		}
		p.pop()

		// Floating crates
		for (let i = 0; i < 10; i++) {
			const ix = p.floor(p.random(cc * 4))
			const iy = p.floor(p.random(cc * 4))
			if (ix > cc - 1 && ix <= cc * 3 && iy > cc - 1 && iy <= cc * 3) continue
			const x = (ix * 0.5 - cc + 0.25) * ss
			const y = (iy * 0.5 - cc + 0.25) * ss
			p.push()
			p.translate(x, y, ss * 0.25)
			p.noFill()
			box(ss * 0.5)
			p.fill(rcol())
			box(ss * p.random(0.12, 0.16))
			p.pop()
		}

		p.strokeWeight(0.8)
		p.stroke(0, 30)

		sandColor = rcol()
		farolColor = rcol()

		// The island: a grid of blocks with a sand border
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const x = (i - cc * 0.5 + 0.5) * ss
				const y = (j - cc * 0.5 + 0.5) * ss
				const sand = i === 0 || j === 0 || i === cc - 1 || j === cc - 1
				const build = p.random(1) < 0.08 && !sand
				const park = !sand && !build && p.random(1) < 0.01

				p.push()
				p.translate(x, y, 0)

				p.stroke(0, 30)
				p.fill("#E6E7E9")
				if (sand) {
					p.fill(sandColor)
					p.noStroke()
				}

				p.translate(0, 0, ss * 0.05)
				if (sand) box(ss, ss, ss * 0.1)
				p.translate(0, 0, ss * 0.05)
				p.translate(0, 0, ss * 0.02)

				if (park) drawPark(x, y, ss)

				if (!sand && !build && !park) drawBlock(x, y, ss, det, des)

				p.stroke(0, 30)
				if (build) {
					drawTower(i, j, cc, ss)
				} else if (sand) {
					let dx = 0
					let dy = 0
					if (i === 0) dx = -1
					if (i === cc - 1) dx = 1
					if (j === 0) dy = -1
					if (j === cc - 1) dy = 1
					p.translate(ss * 0.13 * dx, ss * 0.13 * dy, 0)
					palm(ss * p.random(0.5, 0.75) * 0.6)
				}
				p.pop()
			}
		}

		// Railings around the island
		p.push()
		p.translate(0, 0, ss * 0.03)
		p.stroke(255, 240, 120)
		baranda(p.floor(size / 8), ss * (cc - 1.8), 4.5, false)
		p.stroke(0, 200)
		baranda(p.floor(size / 2), ss * (cc - 1.4), 7, true)
		baranda(p.floor(size / 2), ss * cc * 0.995, 7, true)
		p.pop()

		// Ring road
		p.stroke(0, 30)
		p.translate(0, 0, ss * 0.1)
		p.fill(80)
		p.translate(0, 0, ss * 0.01)
		box(ss * (cc - 1.4), ss * (cc - 1.4), ss * 0.02)
		p.translate(0, 0, ss * 0.01)
		p.fill(200)

		personitas(cc, ss)
		autos(cc, ss)
		nubes()
	}

	const drawPark = (x: number, y: number, ss: number): void => {
		p.fill(rcol())
		p.translate(0, 0, ss * 0.01)
		box(ss * 0.86, ss * 0.86, ss * 0.02)
		p.translate(0, 0, ss * 0.01)

		const cubes = p.floor(p.random(2, 5) * p.random(0.5, 1))
		const positions: Point3[] = []
		for (let k = 0; k < cubes; k++) {
			const s = ss * 0.03
			let xx = p.random(-ss * 0.43, ss * 0.43)
			let yy = p.random(-ss * 0.43, ss * 0.43)
			xx = xx - (xx % s)
			yy = yy - (yy % s)
			let add = true
			for (const other of positions) {
				if (p.dist(xx, yy, other.x, other.y) < s * 1.5) {
					add = false
					break
				}
			}
			if (add) {
				p.noStroke()
				p.push()
				p.translate(xx, yy, s * 0.5)
				p.rotate(p.random(p.TAU))
				const ccc = p.floor(p.random(1, 16 * p.random(0.1, 1)))
				for (let l = 0; l < ccc; l++) {
					p.fill(rcol())
					box(s)
					p.translate(0, 0, s)
				}
				p.pop()
				// The original stores the block position here, not the cube's
				positions.push({ x, y, z: s })
			}
		}
	}

	// A block split into buildings of noise-driven heights
	const drawBlock = (
		x: number,
		y: number,
		ss: number,
		det: number,
		des: number,
	): void => {
		p.stroke(0, 30)
		p.fill(200)
		p.translate(0, 0, ss * 0.01)
		box(ss * 0.86, ss * 0.86, ss * 0.02)
		p.translate(0, 0, ss * 0.01)

		const noi =
			0.1 + p.pow(p.noise(des + x * det * 1.2, des + y * det * 1.2), 1.2)
		const boxes: Box[] = [
			{ x: 0, y: 0, z: 0, w: ss * 0.8, h: ss * 0.8, d: ss * 2 * noi },
		]

		const sub = p.floor(p.random(6))
		for (let k = 0; k < sub; k++) {
			const ind = p.floor(p.random(boxes.length))
			const b = boxes[ind]
			let w1 = p.random(0.3, 0.7)
			let w2 = 1 - w1
			let h1 = p.random(0.3, 0.7)
			let h2 = 1 - h1
			let hor = p.random(1) < 0.5
			if (b.w > b.h) hor = true
			if (b.w < b.h) hor = false
			w1 *= b.w
			w2 *= b.w
			h1 *= b.h
			h2 *= b.h
			if (hor) {
				boxes.push({ ...b, x: b.x - b.w * 0.5 + w1 * 0.5, w: w1 })
				boxes.push({ ...b, x: b.x + b.w * 0.5 - w2 * 0.5, w: w2 })
			} else {
				boxes.push({ ...b, y: b.y - b.h * 0.5 + h1 * 0.5, h: h1 })
				boxes.push({ ...b, y: b.y + b.h * 0.5 - h2 * 0.5, h: h2 })
			}
			boxes.splice(ind, 1)
		}

		for (const b of boxes) {
			b.d =
				ss *
				2 *
				(0.2 +
					p.pow(p.noise(des + x * det * 1.2, des + y * det * 1.2), 1.2) * 0.9)

			let dd = p.random(0.5, 1)
			if (p.random(1) < 0.2) dd = p.random(0.2, 0.5)

			p.fill(p.random(180, 240))
			if (p.random(1) < 0.1) p.fill(rcol())

			const mondrian = p.random(1) < 0.04

			p.push()
			p.translate(b.x, b.y, b.d * 0.5 * dd)
			if (mondrian) {
				const boxes2: Box[] = [
					{ x: 0, y: 0, z: 0, w: b.w, h: b.h, d: b.d * dd },
				]
				const subs = p.floor(p.random(20))
				for (let l = 0; l < subs; l++) {
					const ind = p.floor(p.random(boxes2.length))
					const b2 = boxes2[ind]
					let w1 = p.random(0.3, 0.7)
					let w2 = 1 - w1
					let h1 = p.random(0.3, 0.7)
					let h2 = 1 - h1
					let d1 = p.random(0.3, 0.7)
					// Same as the original, which reuses h1 here
					let d2 = 1 - h1
					const { w, h, d } = b2
					w1 *= w
					w2 *= w
					h1 *= h
					h2 *= h
					d1 *= d
					d2 *= d
					const lowZ = b2.z - d * 0.5 + d1 * 0.5
					const highZ = b2.z + d * 0.5 - d2 * 0.5
					const leftX = b2.x - w * 0.5 + w1 * 0.5
					const rightX = b2.x + w * 0.5 - w2 * 0.5
					const frontY = b2.y - h * 0.5 + h1 * 0.5
					const backY = b2.y + h * 0.5 - h2 * 0.5
					boxes2.push({ x: leftX, y: frontY, z: lowZ, w: w1, h: h1, d: d1 })
					boxes2.push({ x: rightX, y: frontY, z: lowZ, w: w2, h: h1, d: d1 })
					boxes2.push({ x: leftX, y: backY, z: lowZ, w: w1, h: h2, d: d1 })
					boxes2.push({ x: rightX, y: backY, z: lowZ, w: w2, h: h2, d: d1 })
					boxes2.push({ x: leftX, y: frontY, z: highZ, w: w1, h: h1, d: d2 })
					boxes2.push({ x: rightX, y: frontY, z: highZ, w: w2, h: h1, d: d2 })
					boxes2.push({ x: leftX, y: backY, z: highZ, w: w1, h: h2, d: d2 })
					boxes2.push({ x: rightX, y: backY, z: highZ, w: w2, h: h2, d: d2 })
					boxes2.splice(ind, 1)
				}
				for (const o of boxes2) {
					p.push()
					p.translate(o.x, o.y, o.z)
					p.fill(rcol())
					box(o.w, o.h, o.d)
					p.pop()
				}
			} else {
				box(b.w, b.h, b.d * dd)
				if (p.random(1) < 0.8) {
					const xx = b.w * p.random(-0.3, 0.3)
					const yy = b.h * p.random(-0.3, 0.3)
					const ww = b.w * p.random(0.2, 0.3) * p.random(0.5, 1)
					const hh = b.h * p.random(0.2, 0.3) * p.random(0.5, 1)
					const ddd = b.d * p.random(0.05, 0.18) * p.random(0.5, 1)
					p.push()
					p.translate(xx, yy, b.d * dd * 0.5 + ddd * 0.5)
					box(ww, hh, ddd)
					p.pop()
				}
			}
			p.pop()
		}
		p.translate(0, 0, ss * 2 * noi)
	}

	// A tall tower with sky bridges toward the island edges
	const drawTower = (i: number, j: number, cc: number, ss: number): void => {
		p.fill(rcol())
		p.push()
		p.translate(0, 0, ss * 1.2 + p.random(4))

		const x1 = -p.floor(p.random(i))
		const x2 = p.floor(p.random(cc - i - 1))
		const y1 = -p.floor(p.random(j))
		const y2 = p.floor(p.random(cc - j - 1))

		if (x1 !== 0) {
			p.push()
			const dd = ss * x1
			p.translate(-ss * 0.4, 0)
			p.translate(dd * 0.5, 0, 0)
			box(dd, ss * (p.random(1) < 0.5 ? 0.5 : 0.05), ss * 0.05)
			p.pop()
		}
		if (x2 !== 0) {
			p.push()
			const dd = ss * x2
			p.translate(ss * 0.4, 0)
			p.translate(dd * 0.5, 0, 0)
			box(dd, ss * (p.random(1) < 0.5 ? 0.5 : 0.05), ss * 0.05)
			p.pop()
		}
		if (y1 !== 0) {
			p.push()
			const dd = ss * y1
			p.translate(0, -ss * 0.4)
			p.translate(0, dd * 0.5, 0)
			box(ss * (p.random(1) < 0.5 ? 0.5 : 0.05), dd, ss * 0.05)
			p.pop()
		}
		if (y2 !== 0) {
			p.push()
			const dd = ss * y2
			p.translate(0, ss * 0.4)
			p.translate(0, dd * 0.5, 0)
			box(ss * (p.random(1) < 0.5 ? 0.5 : 0.05), dd, ss * 0.05)
			p.pop()
		}
		p.pop()

		p.translate(0, 0, ss * 1.3)
		box(ss * 0.8, ss * 0.8, ss * 2.6)
		const sub = 10
		for (let k = 0; k < sub; k++) {
			const v = p.map(k, 0, sub - 1, -ss * 0.4, ss * 0.4)
			p.push()
			p.translate(v, 0, -ss * 0.7)
			box((ss * 0.6) / sub, ss * 0.9, ss * 0.8)
			p.pop()
			p.push()
			p.translate(0, v, -ss * 0.7)
			box(ss * 0.9, (ss * 0.6) / sub, ss * 0.8)
			p.pop()
			p.push()
			p.translate(v, 0, ss * 0.75)
			box((ss * 0.6) / sub, ss * 0.9, ss)
			p.pop()
			p.push()
			p.translate(0, v, ss * 0.75)
			box(ss * 0.9, (ss * 0.6) / sub, ss)
			p.pop()
		}
		p.translate(0, 0, ss * 1.3)

		p.translate(0, 0, ss * 0.02)
		box(ss * 0.4, ss * 0.4, ss * 0.04)
		p.translate(0, 0, ss * 0.02)

		p.translate(0, 0, ss * 0.06)
		box(ss * 0.12, ss * 0.12, ss * 0.12)
		p.translate(0, 0, ss * 0.06)

		p.fill("#272928")
		p.translate(0, 0, ss * 0.4)
		box(ss * 0.01, ss * 0.01, ss * 0.8)
		p.translate(0, 0, ss * 0.4)
	}

	const baranda = (c: number, ss: number, h: number, tapa: boolean): void => {
		const des = ss * 0.5
		if (tapa) {
			p.noFill()
			p.push()
			p.translate(0, 0, h)
			p.rect(0, 0, des * 2, des * 2)
			p.pop()
		}
		p.beginShape(p.LINES)
		for (let i = 0; i < c; i++) {
			const v = p.map(i, 0, c - 1, -des, des)
			p.vertex(des, v, 0)
			p.vertex(des, v, h)
			p.vertex(-des, v, 0)
			p.vertex(-des, v, h)
			p.vertex(v, des, 0)
			p.vertex(v, des, h)
			p.vertex(v, -des, 0)
			p.vertex(v, -des, h)
		}
		p.endShape()
	}

	const palm = (ss: number): void => {
		p.translate(0, 0, ss * 0.01)
		p.fill("#BCEBD2")
		box(ss * 0.18, ss * 0.18, ss * 0.02)
		p.translate(0, 0, ss * 0.01)

		const col = otherColor(farolColor, sandColor)
		p.fill(col)

		p.push()
		p.noStroke()
		let ms = 1
		for (let i = 0; i < 20; i++) {
			box(ss * 0.05 * ms)
			ms *= 0.97
			p.translate(0, 0, ss * 0.05 * ms)
			p.rotateX(p.random(-0.03, 0.03))
			p.rotateY(p.random(-0.03, 0.03))
			p.rotateZ(p.random(-0.03, 0.03))
		}
		const angle = p.random(p.TAU)
		const da = p.TAU / 6
		for (let i = 0; i < 6; i++) {
			const ang = angle + da * i
			const xx = p.cos(ang) * ss * 0.3
			const yy = p.sin(ang) * ss * 0.3
			p.fill(col)
			p.noStroke()
			p.ellipse(xx, yy, 2, 2)

			const des = ss * 2.2
			p.stroke(withAlpha(col, 200))
			p.noFill()
			curve(xx, yy, -des, xx, yy, 0, 0, 0, 0, 0, 0, -des)
		}
		p.noStroke()
		p.pop()
	}

	// Boats moored around the island, each with a buoy below it
	const drawBarcos = (): void => {
		barcos = []
		const boyas: Point3[] = []
		const cc = p.floor(p.random(300, 800))
		for (let i = 0; i < cc; i++) {
			const x = p.random(-W, W)
			const y = p.random(-H, H)
			const s = BASE * p.random(0.2)
			let add = true
			const sca = 0.42
			if (x >= -W * sca && x <= W * sca && y >= -H * sca && y <= H * sca) {
				add = false
			}
			if (add) {
				for (const other of barcos) {
					if (p.dist(x, y, other.x, other.y) < (s + other.z) * 0.5) {
						add = false
						break
					}
				}
			}
			if (add) barcos.push({ x, y, z: s })
		}

		for (const b of barcos) {
			p.push()
			p.noFill()
			p.stroke(withAlpha(rcol(), 180))
			const a1 = p.random(p.TAU)
			const a2 = a1 + p.random(p.HALF_PI)
			p.strokeWeight(p.random(0.8, 2))
			p.arc(b.x, b.y, b.z, b.z, a1, a2)
			p.stroke(0, 20)
			p.strokeWeight(0.8)

			const c1 = rcol()
			const c2 = otherColor(rcol(), c1)
			p.fill(c1)
			p.ellipse(b.x, b.y, b.z * 0.95, b.z * 0.95)
			p.translate(0, 0, 0.2)
			p.fill(c2)
			p.ellipse(b.x, b.y, b.z * 0.35, b.z * 0.35)
			p.stroke(c1)
			p.line(b.x, b.y, 0, b.x, b.y, -b.z * 0.58)
			p.noStroke()
			p.push()
			p.translate(0, 0, -b.z * 0.58)
			p.fill(withAlpha(c2, 180))
			p.ellipse(b.x, b.y, b.z * 0.1, b.z * 0.1)
			boyas.push({ x: b.x, y: b.y, z: -b.z * 0.58 })
			p.pop()

			p.stroke(0, 20)
			if (p.random(1) < 0.99) {
				p.push()
				p.fill(rcol())
				barco(b.x, b.y, b.z)

				const cubes = p.floor(p.random(2, 5) * p.random(0.5, 1))
				const positions: Point3[] = []
				for (let k = 0; k < cubes; k++) {
					const s = b.z * 0.05
					const x = p.random(-b.z * 0.25 + s * 0.2, b.z * 0.25 - s * 0.2)
					const y = p.random(-b.z * 0.12 + s * 0.2, b.z * 0.12 - s * 0.2)
					let add = true
					for (const other of positions) {
						if (p.dist(x, y, other.x, other.y) < s * 1.5) {
							add = false
							break
						}
					}
					if (add) {
						p.push()
						p.translate(x, y, 0)
						p.rotate(p.random(p.TAU))
						p.fill(rcol())
						box(s)
						p.pop()
						positions.push({ x, y, z: s })
					}
				}
				p.pop()
			}
			p.pop()

			// Faint mooring line toward the island center
			p.strokeWeight(0.8)
			p.stroke(0, 4)
			p.noFill()
			const des = -5000
			curve(b.x, b.y, -des, b.x, b.y, 0, 0, 0, 0, 0, 0, -des)
		}

		// Delaunay nets between boats and between buoys
		p.stroke(255, 40)
		p.noFill()
		p.beginShape(p.LINES)
		for (const [i1, i2, i3] of triangulate(barcos)) {
			const t = [barcos[i1], barcos[i2], barcos[i3]]
			for (let k = 0; k < 3; k++) {
				p.vertex(t[k].x, t[k].y)
				p.vertex(t[(k + 1) % 3].x, t[(k + 1) % 3].y)
			}
		}
		p.endShape()

		p.stroke(255, 80)
		for (const [i1, i2, i3] of triangulate(boyas)) {
			if (p.random(1) < 0.9) continue
			p.fill(withAlpha(rcol(), p.random(10, 60)))
			const z = boyas[i1].z
			p.beginShape()
			p.vertex(boyas[i1].x, boyas[i1].y, z)
			p.vertex(boyas[i2].x, boyas[i2].y, z)
			p.vertex(boyas[i3].x, boyas[i3].y, z)
			p.endShape(p.CLOSE)
		}
	}

	const barco = (x: number, y: number, s: number): void => {
		p.translate(x, y, s * 0.025)
		const mw = s * 0.25
		const mh = s * 0.14
		const md = s * 0.02
		const sca = 0.9
		p.rotate(p.random(p.TAU))

		const faces: [number, number, number][][] = [
			[
				[-mw, -mh, md],
				[mw, -mh * sca, md],
				[mw, mh * sca, md],
				[-mw, mh, md],
			],
			[
				[-mw, -mh, -md],
				[mw, -mh * sca, -md],
				[mw, mh * sca, -md],
				[-mw, mh, -md],
			],
			[
				[-mw, -mh, -md],
				[mw, -mh * sca, -md],
				[mw, -mh * sca, md],
				[-mw, -mh, md],
			],
			[
				[mw, -mh * sca, -md],
				[mw, mh * sca, -md],
				[mw, mh * sca, md],
				[mw, -mh * sca, md],
			],
			[
				[mw, mh * sca, -md],
				[-mw, mh, -md],
				[-mw, mh, md],
				[mw, mh * sca, md],
			],
			[
				[-mw, -mh, -md],
				[-mw, mh, -md],
				[-mw, mh, md],
				[-mw, -mh, md],
			],
		]
		for (const face of faces) {
			p.beginShape()
			for (const [vx, vy, vz] of face) p.vertex(vx, vy, vz)
			p.endShape()
		}

		p.line(0, 0, 0, 0, 0, s * 0.2)
		p.translate(0, 0, s * 0.05)
	}

	// Small standing figures on the beach
	const personitas = (cc: number, ss: number): void => {
		for (let i = 0; i < 600; i++) {
			const xx = p.random(-cc * 0.5 * ss, cc * 0.5 * ss)
			const yy = p.random(-cc * 0.5 * ss, cc * 0.5 * ss)
			if (
				p.abs(xx) < (cc - 1.5) * 0.5 * ss &&
				p.abs(yy) < (cc - 1.5) * 0.5 * ss
			) {
				continue
			}
			let sca = p.random(0.8, 1)
			if (p.random(1) < 0.4) sca *= 0.6
			p.push()
			p.translate(xx, yy)
			p.fill(rcol())
			p.translate(0, 0, ss * 0.1 * sca)
			p.rotate(p.random(p.TAU))
			box(ss * 0.02 * sca, ss * 0.04 * sca, ss * 0.2 * sca)
			p.pop()
		}
	}

	// Cars on the ring road, turned along its sides
	const autos = (cc: number, ss: number): void => {
		const c = p.floor(p.random(200, p.random(200, 1000)))
		for (let i = 0; i < c; i++) {
			const xx = p.random(-(cc - 1.5) * 0.5 * ss, (cc - 1.5) * 0.5 * ss)
			const yy = p.random(-(cc - 1.5) * 0.5 * ss, (cc - 1.5) * 0.5 * ss)
			if (
				p.abs(xx) < (cc - 1.95) * 0.5 * ss &&
				p.abs(yy) < (cc - 1.95) * 0.5 * ss
			) {
				continue
			}
			const sca = p.random(0.8, 1)
			let rot = 0
			if (xx < -yy) rot = 1
			if (-xx + yy > 0) rot += 1
			p.push()
			p.translate(xx, yy, ss * 0.03 * sca)
			p.rotate(p.HALF_PI * rot)
			p.fill(rcol())
			box(ss * 0.06 * sca, ss * 0.2 * sca, ss * 0.06 * sca)
			p.pop()
		}
	}

	// Clouds of small icosahedra, unlit
	const nubes = (): void => {
		const det = p.random(0.001, 0.002) * 4
		const des = p.random(10000)
		p.noLights()
		p.push()
		p.translate(0, 0, 400)
		const count = p.round((180000 * W * H) / (BASE * BASE))
		for (let i = 0; i < count; i++) {
			const x = p.random(-W * 0.5, W * 1.5)
			const y = p.random(-H * 0.5, H * 1.5)
			const z = p.random(-10, 10) - 180
			const bri = -4
			const fill = p.random(220, 240) + bri
			const n = p.constrain(
				p.noise(des + x * det, des + y * det, des + z * det) * 2 - 1.4,
				0,
				1,
			)
			if (n > 0) {
				p.push()
				p.stroke(230 + bri)
				p.fill(fill)
				p.translate(x, y, z)
				p.rotateX(p.random(p.TAU))
				p.rotateY(p.random(p.TAU))
				p.rotateZ(p.random(p.TAU))
				const s = 24 * p.pow(n, 0.3) * p.random(0.5, 1)
				p.scale(s)
				p.model(ico)
				p.pop()
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pathfinder",
	})
}

new p5(sketch)
