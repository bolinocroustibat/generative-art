import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

type Node = { x: number; y: number; s: number }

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

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		for (let i = 0; i < 100; i++) {
			subdivide(rects, p.floor(p.random(rects.length * 0.5)))
		}

		const groups: Node[][] = [[], [], [], []]

		// Processing's default stroke: black
		p.stroke(0)
		p.strokeWeight(0.8 * unit)

		for (const r of rects) {
			p.fill(rcol())
			p.rect(r.x, r.y, r.w, r.h)
			const col = rcol()
			shadow(r.x, r.y, r.w, r.h, col)
			const s = p.min(r.w, r.h) * 0.5
			p.fill(rcol())
			p.ellipse(r.x + r.w * 0.5, r.y + r.h * 0.5, s, s, 64)
			p.fill(rcol())
			p.ellipse(r.x + r.w * 0.5, r.y + r.h * 0.5, s * 0.1, s * 0.1)
			groups[p.floor(p.random(4))].push({
				x: r.x + r.w * 0.5,
				y: r.y + r.h * 0.5,
				s,
			})
		}

		for (const group of groups) {
			const triangles = triangulatePoints(
				group.map((n) => ({ x: n.x, y: n.y })),
			)
			p.stroke(0, 40)
			p.fill(255, 40)
			p.beginShape(p.TRIANGLES)
			for (const t of triangles) {
				if (p.random(1) < 0.9) continue
				for (const v of t) p.vertex(v.x, v.y)
			}
			p.endShape()
		}
		p.pop()
	}

	// Rectangle fading from the top edge, or the left edge, to transparent
	const shadow = (
		x: number,
		y: number,
		w: number,
		h: number,
		col: p5.Color,
	): void => {
		const des = p.random(1) < 0.5
		const solid = alpha(col, 180)
		const clear = alpha(col, 0)
		p.beginShape()
		p.fill(solid)
		p.vertex(x, y)
		p.fill(des ? clear : solid)
		p.vertex(x + w, y)
		p.fill(clear)
		p.vertex(x + w, y + h)
		p.fill(des ? solid : clear)
		p.vertex(x, y + h)
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mosaic_dots",
	})
}

new p5(sketch)
