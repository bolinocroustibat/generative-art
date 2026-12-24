import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled with the canvas height.
const SPACE = 960

const CONFIG = {
	name: "buibui002b",
	rows: 11,
	columns: (p: p5): number => p.floor(p.random(50, 90)),
	circleTries: 400,
	circleSize: (p: p5): number =>
		p.random(980) * p.random(1) * p.random(1) * p.random(0.5, 1),
	circleScale: 1,
	ambient: 240,
	screenShare: 0.8,
	screenSkip: 0.3,
	frustumChance: 0,
	underside: false,
	sparks: false,
	screenDetail: (p: p5): number => p.random(0.002, 0.005) * p.random(0.5, 1),
	screenDetailMin: 0.5,
	screenAlpha: 80,
}

type Rect = { x: number; y: number; w: number; h: number }
type Segment = {
	color: p5.Color
	a: [number, number, number]
	b: [number, number, number]
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		p.noLights()

		const fov = p.PI / 3
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 100)

		const k = p.height / SPACE
		p.push()
		p.translate(0, 0, 200 * k)
		p.scale(0.4 * k)

		const rects: Rect[] = [{ x: 0, y: 0, w: SPACE * 1.82, h: SPACE * 1.82 }]
		for (let i = 0; i < CONFIG.rows; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			rects.push({ x: r.x, y: r.y - r.h * 0.25, w: r.w, h: r.h * 0.5 })
			rects.push({ x: r.x, y: r.y + r.h * 0.25, w: r.w, h: r.h * 0.5 })
			rects.splice(ind, 1)
		}

		const subs = CONFIG.columns(p)
		for (let i = 0; i < subs; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			const m1 = p.random(0.2, 0.8)
			const m2 = 1 - m1
			rects.push({
				x: r.x - r.w * 0.5 + r.w * m1 * 0.5,
				y: r.y,
				w: r.w * m1,
				h: r.h,
			})
			rects.push({
				x: r.x + r.w * 0.5 - r.w * m2 * 0.5,
				y: r.y,
				w: r.w * m2,
				h: r.h,
			})
			rects.splice(ind, 1)
		}

		// Star field.
		for (let i = 0; i < 3000; i++) {
			p.stroke(255, p.random(200))
			p.strokeWeight(p.random(0.5, 3))
			p.point(SPACE * p.random(-1, 1), SPACE * p.random(-1, 1))
		}

		// Packed discs.
		const cirs: [number, number, number][] = []
		for (let i = 0; i < CONFIG.circleTries; i++) {
			const nx = SPACE * p.random(-1, 1)
			const ny = SPACE * p.random(-1, 1)
			const s = CONFIG.circleSize(p)
			let add = true
			for (const c of cirs) {
				if (p.dist(nx, ny, c[0], c[1]) < (s + c[2]) * 0.55) {
					add = false
					break
				}
			}
			if (add) cirs.push([nx, ny, s])
		}
		p.noStroke()
		for (const c of cirs) {
			const col = rcol()
			col.setAlpha(240)
			p.fill(col)
			const d = c[2] * CONFIG.circleScale
			p.ellipse(c[0], c[1], d, d, 48)
			p.fill(255)
			p.ellipse(c[0], c[1], c[2] * 0.05, c[2] * 0.05, 12)
		}

		p.stroke(255, 180)
		p.strokeWeight(1)
		p.noFill()
		p.rectMode(p.CENTER)
		for (const r of rects) p.rect(r.x, r.y, r.w - 4, r.h - 4)

		const screens: Rect[] = []
		const rem = p.floor(rects.length * CONFIG.screenShare)
		for (let i = 0; i < rem; i++) {
			const ind = p.floor(p.random(rects.length))
			screens.push(rects[ind])
			rects.splice(ind, 1)
		}

		p.noStroke()
		for (const s of screens) {
			if (p.random(1) < CONFIG.screenSkip) continue
			screen(s.x, s.y, s.w - 30, s.h - 40)
		}

		const amb = CONFIG.ambient
		p.ambientLight(amb, amb, amb)
		p.directionalLight(255, 100, 100, -1, 0, 0)
		p.directionalLight(60, 60, 120, 1, 0, 0)
		p.directionalLight(220, 120, 120, 0, 1, 0)

		for (const r of rects) {
			p.stroke(0, 50)
			p.strokeWeight(0.8)
			p.push()
			p.translate(r.x, r.y)
			const aw = 0.4 + p.floor(p.random(0.6, 2)) * 0.6
			const ah = 0.4 + p.floor(p.random(0.6, 2)) * 0.6
			const d = p.min(p.min(r.w, r.h) * 0.2, 100 + p.floor(p.random(1.4)) * 50)
			const col = p.lerpColor(rcol(), p.color(240), p.random(0.4))

			if (p.random(1) < CONFIG.frustumChance) {
				p.push()
				p.noFill()
				p.box(r.w, r.h, d)
				p.fill(col)
				piras(r.w, r.h, d, aw, ah)
				p.box(r.w * p.random(0.01, 0.02), r.h * 0.98, d * 0.98)
				p.translate(0, 0, d + d * 0.02)
				const bb = p.min(r.w, r.h) * 0.08
				p.box(r.w * aw - bb, r.h * ah - bb, d * 0.04)
				p.pop()
			} else {
				const cc = p.floor(p.random(4, 18))
				const ss = r.h / cc
				const amp = p.random(1) < 0.5 ? 1 : p.random(0.4, 1)
				p.fill(rcol())
				p.box(r.w * 0.94, r.h * 0.94, d * 0.94)
				p.fill(col)
				for (let j = 0; j < cc; j++) {
					p.push()
					p.translate(0, ss * (j - cc * 0.5 + 0.5), 0)
					p.box(r.w, ss * amp, d)
					p.pop()
				}
			}

			p.translate(0, r.h * 0.5, d * 0.5)
			p.rotateX(p.HALF_PI)
			if (p.random(1) < 0.4) {
				if (CONFIG.underside) p.box(r.w, d, d * 0.02)
			} else {
				p.stroke(0, 200)
				if (CONFIG.underside) {
					const segments: Segment[] = []
					grid(segments, p.color(0, 200), 0, 0, 0, r.w, d, 30)
					drawSegments(segments, 1)
				}
			}

			if (CONFIG.sparks) {
				const segments: Segment[] = []
				for (let n = 0; n < r.w * 0.2; n++) {
					const x = r.w * p.random(-0.5, 0.5)
					const y = r.h * p.random(-0.08, 0.08)
					const color = p.lerpColor(rcol(), p.color(0), p.random(1))
					color.setAlpha(150)
					segments.push({
						color,
						a: [x, y, 1],
						b: [
							x + p.random(-0.01, 0.01) * r.h,
							y,
							r.h * p.random(0.1, 0.2) * 0.24,
						],
					})
				}
				drawSegments(segments, 2)
			}
			p.pop()
		}

		const segments: Segment[] = []
		p.fill(0)
		p.noStroke()
		for (const r of rects) {
			if (p.random(1) < 0.6) continue
			const color = p.lerpColor(rcol(), p.color(0), 0.95)
			color.setAlpha(120)
			const d = p.min(p.min(r.w, r.h) * 0.2, 100 + p.floor(p.random(1.4)) * 50)
			const z = d * 1.14
			grid(segments, color, r.x, r.y, z, r.h * 0.8, r.h * 0.9, 20)
			segments.push({ color, a: [r.x, r.y, z], b: [r.x, r.y, z + 40] })
			const top = z + 40
			p.push()
			p.translate(r.x, r.y, top)
			p.box(1)
			p.pop()
			segments.push({ color, a: [r.x - 4, r.y, top], b: [r.x + 4, r.y, top] })
			segments.push({ color, a: [r.x, r.y - 4, top], b: [r.x, r.y + 4, top] })
			const mm = p.min(p.min(r.w, r.h) * 0.5, 8)
			square(segments, color, r.x, r.y, top, mm)
			square(segments, color, r.x, r.y, top, mm * 1.8)
		}
		drawSegments(segments, 0.8)

		// Thin poles in front of everything.
		const poles: Segment[] = []
		const black = p.color(0)
		for (let i = 0; i < 8; i++) {
			const x = SPACE * p.random(-0.7, 0.7)
			const z = 300
			poles.push({ color: black, a: [x, -SPACE, z], b: [x, SPACE, z] })
			for (let j = 0; j < 80; j++) {
				const y = p.random(-SPACE, SPACE)
				const m = p.random(2, 5) * 0.5
				poles.push({ color: black, a: [x - m, y, z - m], b: [x + m, y, z - m] })
				poles.push({ color: black, a: [x + m, y, z - m], b: [x + m, y, z + m] })
				poles.push({ color: black, a: [x + m, y, z + m], b: [x - m, y, z + m] })
				poles.push({ color: black, a: [x - m, y, z + m], b: [x - m, y, z - m] })
			}
		}
		drawSegments(poles, 0.2)
		p.pop()
	}

	// A noise-colored pixel panel, built as a texture.
	const screen = (x: number, y: number, w: number, h: number): void => {
		const max = CONFIG.screenDetail(p)
		const pwr = p.random(20) * p.random(1)
		const det = (): number => p.random(max * CONFIG.screenDetailMin, max)
		const des1 = p.random(1000)
		const det1 = det()
		const des2 = p.random(1000)
		const det2 = det()
		const des3 = p.random(1000)
		const det3 = det()
		const des4 = p.random(1000)
		const det4 = det()

		p.fill(0, 80)
		p.rect(x, y, w + 5, h + 5)

		const tw = p.max(1, p.floor(w))
		const th = p.max(1, p.floor(h))
		const acc = new Float32Array(tw * th * 3)
		const add = (cx: number, cy: number, s: number, c: number[]): void => {
			const lo = -1
			const hi = s === 2 ? 0 : 1
			for (let v = cy + lo; v <= cy + hi; v++) {
				if (v < 0 || v >= th) continue
				for (let u = cx + lo; u <= cx + hi; u++) {
					if (u < 0 || u >= tw) continue
					const o = (v * tw + u) * 3
					acc[o] += c[0]
					acc[o + 1] += c[1]
					acc[o + 2] += c[2]
				}
			}
		}
		const shade = (n: number, alpha: number): number[] => {
			const n2 = n - (n % 1) + (n % 1) ** pwr
			const c = getColor(n2)
			const a = (alpha / 255) * 2
			return [p.red(c) * a, p.green(c) * a, p.blue(c) * a]
		}

		for (let row = 2; row < h - 1; row += 3) {
			for (let col = 2; col < w - 1; col += 3) {
				const xx = x + col - w * 0.5
				const yy = y + row - h * 0.5
				const dx = p.noise(des2 + xx * det2, des2 + yy * det2)
				const dy = p.noise(des3 + xx * det3, des3 + yy * det3)
				let n = p.noise(des1 + xx * det1 + dx, des1 + yy * det2 + dy) * 20
				add(col, row, 2, shade(n, CONFIG.screenAlpha))
				n = p.noise(des4 + xx * det4 + dx, des4 + yy * det4 + dy) * 20
				add(col, row, 3, shade(n, 120))
			}
		}

		const img = p.createImage(tw, th)
		img.loadPixels()
		for (let i = 0; i < tw * th; i++) {
			img.pixels[i * 4] = acc[i * 3]
			img.pixels[i * 4 + 1] = acc[i * 3 + 1]
			img.pixels[i * 4 + 2] = acc[i * 3 + 2]
			img.pixels[i * 4 + 3] = 240
		}
		img.updatePixels()
		p.push()
		p.translate(x, y, 0.5)
		p.texture(img)
		p.plane(w, h)
		p.pop()
	}

	const square = (
		segments: Segment[],
		color: p5.Color,
		x: number,
		y: number,
		z: number,
		s: number,
	): void => {
		const m = s * 0.5
		segments.push({ color, a: [x - m, y - m, z], b: [x + m, y - m, z] })
		segments.push({ color, a: [x + m, y - m, z], b: [x + m, y + m, z] })
		segments.push({ color, a: [x + m, y + m, z], b: [x - m, y + m, z] })
		segments.push({ color, a: [x - m, y + m, z], b: [x - m, y - m, z] })
	}

	const grid = (
		segments: Segment[],
		color: p5.Color,
		x: number,
		y: number,
		z: number,
		w: number,
		h: number,
		cc: number,
	): void => {
		for (let i = 0; i <= cc; i++) {
			const v = i / cc - 0.5
			segments.push({
				color,
				a: [x - w * 0.5, y + h * v, z],
				b: [x + w * 0.5, y + h * v, z],
			})
			segments.push({
				color,
				a: [x + w * v, y - h * 0.5, z],
				b: [x + w * v, y + h * 0.5, z],
			})
		}
	}

	const drawSegments = (segments: Segment[], weight: number): void => {
		if (segments.length === 0) return
		p.push()
		p.strokeWeight(weight)
		p.noFill()
		p.beginShape(p.LINES)
		for (const s of segments) {
			p.stroke(s.color)
			p.vertex(s.a[0], s.a[1], s.a[2])
			p.vertex(s.b[0], s.b[1], s.b[2])
		}
		p.endShape()
		p.pop()
	}

	// A frustum: a rect base narrowing to a smaller top face.
	const piras = (
		w: number,
		h: number,
		d: number,
		aw: number,
		ah: number,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		const b: [number, number, number][] = [
			[-mw, -mh, 0],
			[mw, -mh, 0],
			[mw, mh, 0],
			[-mw, mh, 0],
		]
		const t: [number, number, number][] = [
			[-mw * aw, -mh * ah, d],
			[mw * aw, -mh * ah, d],
			[mw * aw, mh * ah, d],
			[-mw * aw, mh * ah, d],
		]
		const faces = [b, t]
		for (let i = 0; i < 4; i++) {
			const j = (i + 1) % 4
			faces.push([b[i], b[j], t[j], t[i]])
		}
		p.beginShape(p.QUADS)
		for (const f of faces) {
			const [a, c, e] = f
			const n = p5.Vector.cross(
				p.createVector(c[0] - a[0], c[1] - a[1], c[2] - a[2]),
				p.createVector(e[0] - a[0], e[1] - a[1], e[2] - a[2]),
			).normalize()
			for (const v of f) {
				p.normal(n.x, n.y, n.z)
				p.vertex(v[0], v[1], v[2])
			}
		}
		p.endShape()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, v % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: CONFIG.name,
	})
}

new p5(sketch)
