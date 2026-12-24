import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

type Point = { x: number; y: number; z: number }
type Box = { x: number; y: number; z: number; w: number; h: number; d: number }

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

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const withAlpha = (c: p5.Color, alpha: number): p5.Color => {
		c.setAlpha(alpha)
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Everything is drawn in order, boxes included: no depth test
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.background(250)
		p.rectMode(p.CENTER)
		p.push()
		// Top-left origin, then the 960 space centered and scaled to cover the canvas
		const unit = Math.max(p.width, p.height) / SPACE
		p.translate(-p.width / 2, -p.height / 2)
		p.translate((p.width - SPACE * unit) / 2, (p.height - SPACE * unit) / 2)
		p.scale(unit)

		const cc = 120
		const ss = SPACE / cc

		const points: Point[] = []
		for (let i = 0; i < 50; i++) {
			const s = ss * Math.trunc(2 ** Math.trunc(p.random(6) * p.random(0.5, 1)))
			let xx = p.random(s, SPACE - s)
			let yy = p.random(s, SPACE - s)
			xx -= xx % ss
			yy -= yy % ss
			xx += ss * 0.5
			yy += ss * 0.5
			points.push({ x: xx, y: yy, z: s })
		}

		// Faint grid with scattered squares
		p.noFill()
		let prob = p.random(0.3, 0.5)
		for (let j = 1; j < cc; j++) {
			for (let i = 1; i < cc; i++) {
				p.stroke(0, 6)
				p.rect(i * ss, j * ss, ss, ss)

				if (p.random(1) < prob) {
					p.noStroke()
					const aa = ss * p.random(0.6)
					p.fill(withAlpha(rcol(), p.random(180, 240)))
					p.rect(i * ss, j * ss, aa, aa)
					p.fill(withAlpha(rcol(), p.random(180)))
					prob = p.random(p.random(0.3), p.random(0.5))
				}
			}
		}

		// Bands joining pairs of squares
		p.noStroke()
		for (let i = 0; i < 16; i++) {
			const p1 = points[p.floor(p.random(points.length))]
			const p2 = points[p.floor(p.random(points.length))]
			const ms1 = p1.z * 0.5
			const ms2 = p2.z * 0.5
			const c1 = rcol()
			const c2 = rcol()
			p.beginShape(p.TRIANGLES)
			let quad: [number, number, p5.Color][]
			if (Math.abs(p1.x - p2.x) < Math.abs(p1.y - p2.y)) {
				const m = p1.y > p2.y ? -1 : 1
				quad = [
					[p1.x - ms1, p1.y + ms1 * m, c1],
					[p1.x + ms1, p1.y + ms1 * m, c1],
					[p2.x + ms2, p2.y - ms2 * m, c2],
					[p2.x - ms2, p2.y - ms2 * m, c2],
				]
			} else {
				const m = p1.x > p2.x ? -1 : 1
				quad = [
					[p1.x + ms1 * m, p1.y - ms1, c1],
					[p1.x + ms1 * m, p1.y + ms1, c1],
					[p2.x - ms2 * m, p2.y + ms2, c2],
					[p2.x - ms2 * m, p2.y - ms2, c2],
				]
			}
			for (const k of [0, 1, 2, 0, 2, 3]) {
				const [x, y, c] = quad[k]
				p.fill(c)
				p.vertex(x, y)
			}
			p.endShape()
		}

		// Nested squares, each with a cluster of subdivided boxes
		for (const pt of points) {
			p.noStroke()
			p.fill(0, p.random(50))
			const dx = ss * Math.trunc(p.random(-4, 4))
			const dy = ss * Math.trunc(p.random(-4, 4))
			p.rect(pt.x + dx, pt.y + dy, pt.z, pt.z)

			p.fill(rcol())
			p.rect(pt.x, pt.y, pt.z, pt.z)
			p.fill(rcol())
			p.rect(pt.x, pt.y, pt.z * 0.5, pt.z * 0.5)
			p.fill(rcol())
			p.rect(pt.x, pt.y, pt.z * 0.25, pt.z * 0.25)

			const boxes: Box[] = []
			const dd = pt.z * 0.25 * Math.trunc(p.random(1, 8))
			boxes.push({
				x: 0,
				y: 0,
				z: dd * 0.5,
				w: pt.z * 0.25,
				h: pt.z * 0.25,
				d: dd,
			})

			const sub = Math.trunc(p.random(40) * p.random(1))
			for (let i = 0; i < sub; i++) {
				const ind = p.floor(p.random(boxes.length))
				const b = boxes[ind]
				const mw = b.w * 0.5
				const mh = b.h * 0.5
				const md = b.d * 0.5
				for (const sz of [-1, 1]) {
					for (const sy of [-1, 1]) {
						for (const sx of [-1, 1]) {
							boxes.push({
								x: b.x + sx * mw * 0.5,
								y: b.y + sy * mh * 0.5,
								z: b.z + sz * md * 0.5,
								w: mw,
								h: mh,
								d: md,
							})
						}
					}
				}
				boxes.splice(ind, 1)
			}

			p.push()
			p.translate(pt.x, pt.y, 0)
			const prob2 = p.random(1)
			p.noStroke()
			for (const b of boxes) {
				if (p.random(1) < prob2) continue
				p.push()
				p.fill(rcol())
				p.translate(b.x, b.y, b.z)
				p.box(b.w, b.h, b.d)
				p.pop()
			}
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "patulin",
	})
}

new p5(sketch)
