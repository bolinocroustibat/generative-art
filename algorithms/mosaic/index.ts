import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }
type Vec = { x: number; y: number }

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

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const alpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	const subdivide = (rects: Rect[], index: number): void => {
		const r = rects[index]
		const mw = r.w * 0.5
		const mh = r.h * 0.5
		rects.push({ x: r.x, y: r.y, w: mw, h: mh })
		rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
		rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
		rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
		rects.splice(index, 1)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())

		p.push()
		p.translate(-p.width / 2, -p.height / 2)

		const unit = p.min(p.width, p.height) / 960
		// Processing's default stroke: black, 1 px
		p.stroke(0)
		p.strokeWeight(unit)

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		for (let i = 0; i < 100; i++) {
			subdivide(rects, p.floor(p.random(rects.length * 0.5)))
		}

		const points: Vec[] = []
		for (const r of rects) {
			p.fill(rcol())
			p.rect(r.x, r.y, r.w, r.h)
			const col = rcol()
			p.random(4) // shadow direction, unused in the original
			shadow(r.x, r.y, r.w, r.h, col)
			const s = p.min(r.w, r.h) * 0.05
			p.fill(rcol())
			p.ellipse(r.x + r.w * 0.5, r.y + r.h * 0.5, s, s)
			points.push({ x: r.x + r.w * 0.5, y: r.y + r.h * 0.5 })
		}

		const triangles = triangulatePoints(points)

		p.stroke(0, 120)
		p.strokeWeight(0.6 * unit)
		p.noFill()
		p.beginShape(p.TRIANGLES)
		for (const t of triangles) {
			for (const v of t) p.vertex(v.x, v.y)
		}
		p.endShape()

		p.beginShape(p.TRIANGLES)
		for (const t of triangles) {
			if (p.random(1) < 0.2) continue
			p.fill(alpha(rcol(), 60))
			p.vertex(t[0].x, t[0].y)
			p.fill(alpha(rcol(), 0))
			p.vertex(t[1].x, t[1].y)
			p.vertex(t[2].x, t[2].y)
		}
		p.endShape()

		p.beginShape(p.TRIANGLES)
		for (const t of triangles) {
			if (p.random(1) < 0.2) continue
			p.fill(0, 20)
			p.vertex(t[0].x, t[0].y)
			p.fill(0, 0)
			p.vertex(t[1].x, t[1].y)
			p.vertex(t[2].x, t[2].y)
		}
		p.endShape()
		p.pop()
	}

	// Rectangle fading from the top edge to the bottom edge
	const shadow = (
		x: number,
		y: number,
		w: number,
		h: number,
		col: p5.Color,
	): void => {
		p.beginShape()
		p.fill(alpha(col, 80))
		p.vertex(x, y)
		p.vertex(x + w, y)
		p.fill(alpha(col, 0))
		p.vertex(x + w, y + h)
		p.vertex(x, y + h)
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mosaic",
	})
}

new p5(sketch)
