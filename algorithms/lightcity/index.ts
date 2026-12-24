import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"
import {
	type CityView,
	drawPanes,
	PaneBatch,
	type Rgba,
} from "../../helpers/lightcity.ts"

type Rect = { x: number; y: number; w: number; h: number }
type Point = { x: number; y: number; z: number }

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const subdivide = (rects: Rect[], r: Rect): void => {
		const mw = r.w * 0.5
		const mh = r.h * 0.5
		rects.push({ x: r.x, y: r.y, w: mw, h: mh })
		rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
		rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
		rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
		rects.splice(rects.indexOf(r), 1)
	}

	const lerp3 = (a: Point, b: Point, t: number): Point => ({
		x: a.x + (b.x - a.x) * t,
		y: a.y + (b.y - a.y) * t,
		z: a.z + (b.z - a.z) * t,
	})

	// A wall from top edge p1-p2 down to p3-p4, covered with a grid of window panes
	const windows = (
		batch: PaneBatch,
		p1: Point,
		p2: Point,
		p3: Point,
		p4: Point,
		sub1: number,
		sub2: number,
	): void => {
		const ang = p.atan2(p2.y - p1.y, p2.x - p1.x)
		const pos = p.random(0.2, 0.8) * p.random(1)
		const dis1 = p.dist(p1.x, p1.y, p2.x, p2.y)
		const dis2 = p.abs(p2.z - p3.z)
		const ww = (dis1 / sub2) * p.random(0.2, 0.9)
		const hh = (dis2 / sub1) * p.random(0.2, 0.9)
		const dark: Rgba = [0, 0, 0, 1]
		const lit: Rgba = [1, 220 / 255, 200 / 255, 1]
		for (let j = 0; j < sub2; j++) {
			const m1 = (j + 0.5) / sub2
			const a1 = lerp3(p1, p2, m1)
			const a2 = lerp3(p4, p3, m1)
			for (let i = 0; i < sub1; i++) {
				const pt = lerp3(a1, a2, (i + 0.5) / sub1)
				batch.add(pt.x, pt.y, pt.z, ang, ww, hh, p.random(1) < pos ? lit : dark)
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)
		const unit = p.min(p.width, p.height) / SPACE
		const width = p.width / unit
		const height = p.height / unit

		const view: CityView = {
			width,
			height,
			translateZ: -400,
			rotateX: p.PI * 0.25 + p.random(-0.3, 0.2),
			rotateZ: p.PI * (0.25 + p.random(10.5)),
			scale: 1.9,
			centered: true,
			ambient: 120 / 255,
			lights: [
				{ color: [10 / 255, 20 / 255, 30 / 255], direction: [0, -0.5, -1] },
				{
					color: [180 / 255, 160 / 255, 160 / 255],
					direction: [-0.8, 0.5, -1],
				},
			],
			stroke: null,
		}

		const rects: Rect[] = [
			{ x: -SPACE * 0.5, y: -SPACE * 0.5, w: SPACE, h: SPACE },
		]
		for (let i = 0; i < 100; i++) {
			subdivide(rects, rects[p.floor(p.random(rects.length * 0.5))])
		}
		const points = rects.map((r) => ({
			x: r.x + r.w * 0.5,
			y: r.y + r.h * 0.5,
		}))
		const triangles = triangulatePoints(points)

		const batch = new PaneBatch()
		for (const [t1, t2, t3] of triangles) {
			const h = p.random(300) * p.random(1)
			const sub1 = p.floor(p.random(16, 28))
			const sub2 = p.floor(p.random(16, 28))
			const top = (q: { x: number; y: number }): Point => ({
				x: q.x,
				y: q.y,
				z: h,
			})
			const ground = (q: { x: number; y: number }): Point => ({
				x: q.x,
				y: q.y,
				z: 0,
			})
			windows(batch, top(t1), top(t2), ground(t2), ground(t1), sub1, sub2)
			windows(batch, top(t3), top(t2), ground(t2), ground(t3), sub1, sub2)
			windows(batch, top(t1), top(t3), ground(t3), ground(t1), sub1, sub2)
		}
		drawPanes(p, view, batch)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lightcity",
	})
}

new p5(sketch)
