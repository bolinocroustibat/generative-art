import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }

type Rect = {
	x: number
	y: number
	w: number
	h: number
	str: number
	col: p5.Color
	shw1: p5.Color
	shw2: p5.Color
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let W = 1920
	let H = 1080

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const rgba = (c: p5.Color, alpha: number): string =>
		`rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`

	// Quad shaded from the edge a-b (colorA) to the edge c-d (colorB)
	const gradQuad = (
		a: Point,
		b: Point,
		c: Point,
		d: Point,
		colorA: string,
		colorB: string,
	): void => {
		const gradient = ctx.createLinearGradient(
			(a.x + b.x) * 0.5,
			(a.y + b.y) * 0.5,
			(c.x + d.x) * 0.5,
			(c.y + d.y) * 0.5,
		)
		gradient.addColorStop(0, colorA)
		gradient.addColorStop(1, colorB)
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(a.x, a.y)
		ctx.lineTo(b.x, b.y)
		ctx.lineTo(c.x, c.y)
		ctx.lineTo(d.x, d.y)
		ctx.closePath()
		ctx.fill()
	}

	const pt = (x: number, y: number): Point => ({ x, y })

	const makeRect = (): Rect => {
		let x = p.random(W)
		let y = p.random(H)
		x -= x % 40
		y -= y % 40
		const w = 80 + p.floor(p.random(4) * p.random(p.random(40, 200)))
		const str = p.random(p.random(2, 7), w * p.random(0.1, 0.2))
		const col = p.color(rcol())
		return {
			x,
			y,
			w,
			h: w,
			str,
			col,
			shw1: p.lerpColor(col, p.color(0), 0.1),
			shw2: p.lerpColor(col, p.color(0), 0.2),
		}
	}

	const showRect = (r: Rect): void => {
		const { x, y, w, h, str, col } = r
		ctx.globalCompositeOperation = "lighter"
		const tl = pt(x - w * 0.5, y - h * 0.5)
		const tr = pt(x + w * 0.5, y - h * 0.5)
		const br = pt(x + w * 0.5, y + h * 0.5)
		const bl = pt(x - w * 0.5, y + h * 0.5)
		const a1 = p.random(p.random(10), 30)
		const a2 = p.random(20) * p.random(1)
		gradQuad(tl, tr, br, bl, rgba(col, a1), rgba(col, a2))
		const a3 = p.random(10) * p.random(1)
		const a4 = p.random(20)
		gradQuad(tl, tr, br, bl, rgba(col, a3), rgba(col, a4))
		ctx.globalCompositeOperation = "source-over"

		p.strokeWeight(str)
		p.stroke(col)
		p.noFill()
		p.rect(x, y, w, h)
		p.noStroke()
		p.fill(255, 20)
		p.rect(x, y, 20, 20)
		p.fill(255)
		p.rect(x, y, 5, 5)

		const bb = str * 0.25
		const s1 = rgba(r.shw1, 255)
		const s2 = rgba(r.shw2, 255)
		const hs = str * 0.5
		gradQuad(
			pt(x - w * 0.5 - hs, y + h * 0.5 + hs),
			pt(x - w * 0.5 - hs, y - h * 0.5 - hs),
			pt(x - w * 0.5 - hs - bb, y - h * 0.5 - hs + bb),
			pt(x - w * 0.5 - hs - bb, y + h * 0.5 + hs + bb),
			s1,
			s2,
		)
		gradQuad(
			pt(x - w * 0.5 - hs, y + h * 0.5 + hs),
			pt(x + w * 0.5 + hs, y + h * 0.5 + hs),
			pt(x + w * 0.5 + hs - bb, y + h * 0.5 + hs + bb),
			pt(x - w * 0.5 - hs - bb, y + h * 0.5 + hs + bb),
			s1,
			s2,
		)
		gradQuad(
			pt(x + w * 0.5 - hs, y + h * 0.5 - hs),
			pt(x + w * 0.5 - hs, y - h * 0.5 + hs),
			pt(x + w * 0.5 - hs - bb, y - h * 0.5 + hs + bb),
			pt(x + w * 0.5 - hs - bb, y + h * 0.5 - hs),
			s1,
			s2,
		)
		gradQuad(
			pt(x - w * 0.5 + hs, y - h * 0.5 + hs),
			pt(x + w * 0.5 - hs, y - h * 0.5 + hs),
			pt(x + w * 0.5 - hs - bb, y - h * 0.5 + hs + bb),
			pt(x - w * 0.5 + hs, y - h * 0.5 + hs + bb),
			s1,
			s2,
		)
	}

	// A vertical edge (x3 == x4) crossing a horizontal edge
	const lineLineIntersect = (
		x1: number,
		y1: number,
		x2: number,
		x3: number,
		y3: number,
		x4: number,
		y4: number,
	): Point | null => {
		if (p.abs(x3 - x4) < 0.1) {
			const x = x3
			const y = y1
			if (
				x > p.min(x1, x2) &&
				x < p.max(x1, x2) &&
				y > p.min(y3, y4) &&
				y < p.max(y3, y4)
			)
				return pt(x, y)
		}
		return null
	}

	const interceptions = (r1: Rect, r2: Rect): Point[] => {
		const r1x1 = r1.x - r1.w * 0.5
		const r1x2 = r1.x + r1.w * 0.5
		const r1y1 = r1.y - r1.h * 0.5
		const r1y2 = r1.y + r1.h * 0.5
		const r2x1 = r2.x - r2.w * 0.5
		const r2x2 = r2.x + r2.w * 0.5
		const r2y1 = r2.y - r2.h * 0.5
		const r2y2 = r2.y + r2.h * 0.5
		return [
			lineLineIntersect(r1x1, r1y1, r1x2, r2x1, r2y1, r2x1, r2y2),
			lineLineIntersect(r1x1, r1y1, r1x2, r2x2, r2y1, r2x2, r2y2),
			lineLineIntersect(r1x1, r1y2, r1x2, r2x1, r2y1, r2x1, r2y2),
			lineLineIntersect(r1x1, r1y2, r1x2, r2x2, r2y1, r2x2, r2y2),
		].filter((q): q is Point => q !== null)
	}

	// Shadow cast where two frames cross
	const showInterception = (q: Point, r1: Rect, r2: Rect): void => {
		const sel = p.floor(p.random(4))
		const amp = p.random(0.5, 1) * 2
		const c1 = "rgba(0, 0, 0, 0.157)"
		const c2 = "rgba(0, 0, 0, 0)"
		const a = r2.str
		const b = r1.str
		if (sel === 0)
			gradQuad(
				pt(q.x - a * 0.5, q.y - b * 0.5),
				pt(q.x - a * 0.5, q.y + b * 0.5),
				pt(q.x - a * amp, q.y + b * 0.5),
				pt(q.x - a * amp, q.y - b * 0.5),
				c1,
				c2,
			)
		if (sel === 1)
			gradQuad(
				pt(q.x + a * 0.5, q.y - b * 0.5),
				pt(q.x + a * 0.5, q.y + b * 0.5),
				pt(q.x + a * amp, q.y + b * 0.5),
				pt(q.x + a * amp, q.y - b * 0.5),
				c1,
				c2,
			)
		if (sel === 2)
			gradQuad(
				pt(q.x - a * 0.5, q.y - b * 0.5),
				pt(q.x + a * 0.5, q.y - b * 0.5),
				pt(q.x + a * 0.5, q.y - b * amp),
				pt(q.x - a * 0.5, q.y - b * amp),
				c1,
				c2,
			)
		if (sel === 3)
			gradQuad(
				pt(q.x - a * 0.5, q.y + b * 0.5),
				pt(q.x + a * 0.5, q.y + b * 0.5),
				pt(q.x + a * 0.5, q.y + b * amp),
				pt(q.x - a * 0.5, q.y + b * amp),
				c1,
				c2,
			)
	}

	// Elbow connector between two points
	const rectLine = (x1: number, y1: number, x2: number, y2: number): void => {
		const ax = x1 + 0.5
		const ay = y1 + 0.5
		const bx = x2 + 0.5
		const by = y2 + 0.5
		const cx = (ax + bx) * 0.5
		const cy = (ay + by) * 0.5
		p.noFill()
		p.beginShape()
		p.vertex(ax, ay)
		if (p.abs(ax - bx) > p.abs(ay - by)) {
			p.vertex(cx, ay)
			p.vertex(cx, by)
		} else {
			p.vertex(ax, cy)
			p.vertex(bx, cy)
		}
		p.vertex(bx, by)
		p.endShape()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())

		// Drawn in a space 1080 units tall, scaled to the canvas
		const unit = p.min(p.width, p.height) / 1080
		W = p.width / unit
		H = p.height / unit
		p.push()
		p.scale(unit)
		p.rectMode(p.CENTER)
		p.noStroke()

		for (let j = 0; j < H / 40 + 1; j++) {
			for (let i = 0; i < W / 40 + 1; i++) {
				const x = i * 40
				const y = j * 40
				let s = 4 * p.floor(p.random(1, 4))
				if (p.random(1) < 0.4) s *= 0.5
				if (p.random(1) < 0.4) {
					if (p.random(1) < 0.03) {
						const cc = p.floor(p.random(3, p.random(6, 12) * p.random(1)))
						for (let jj = -cc; jj <= cc; jj++) {
							for (let ii = -cc; ii <= cc; ii++) {
								p.fill(rcol())
								p.rect(x + ii * s, y + jj * s, s * 0.5, s * 0.5)
							}
						}
					}
					p.fill(rcol())
					p.rect(x, y, s, s)
				}
			}
		}

		for (let i = 0; i < 400; i++) {
			let x = p.random(-120, W + 120)
			let y = p.random(-120, H + 120)
			const s = p.random(40) * p.random(1)
			x -= x % 40
			y -= y % 40
			p.fill(rcol())
			p.rect(x, y, s, s)
		}

		const rects: Rect[] = []
		for (let i = 0; i < 52; i++) {
			const r = makeRect()
			const blocked = rects.some(
				(o) => p.abs(r.x - o.x) < 0.5 && r.x - o.y < 0.5,
			)
			if (!blocked) rects.push(r)
		}

		for (let i = 0; i < rects.length * 2; i++) {
			const r1 = rects[p.floor(p.random(rects.length))]
			const r2 = rects[p.floor(p.random(rects.length))]
			p.stroke(255 * p.floor(p.random(2)))
			p.strokeWeight(p.random(p.random(0.5, 1.5), 2.5))
			rectLine(r1.x, r1.y, r2.x, r2.y)
		}

		for (const r of rects) {
			showRect(r)
			const inters: [Point, Rect][] = []
			for (const r2 of rects) {
				for (const q of interceptions(r, r2)) inters.push([q, r2])
			}
			for (const [q, r2] of inters) showInterception(q, r, r2)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "intercep",
	})
}

new p5(sketch)
