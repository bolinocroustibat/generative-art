import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }
type Vec3 = [number, number, number]
type Face = { gray: number; normal: Vec3; points: Vec3[] }

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const canvasElement = (): HTMLCanvasElement =>
		(p.drawingContext as WebGL2RenderingContext).canvas as HTMLCanvasElement

	// The scene is heavy, so it is built on the next frame and flagged done afterwards
	p.draw = (): void => {
		render()
		p.noLoop()
		canvasElement().dataset.done = "true"
	}

	const generate = (): void => {
		canvasElement().dataset.done = "false"
		p.loop()
	}

	const render = (): void => {
		p.background("#c4c2c0")
		p.randomSeed(seed)

		p.ambientLight(120, 120, 120)
		p.directionalLight(10, 20, 30, 0, -0.5, -1)
		p.directionalLight(180, 160, 160, -0.8, 0.5, -1)

		const span = p.max(p.width, p.height) * 8
		p.ortho(-p.width / 2, p.width / 2, -p.height / 2, p.height / 2, -span, span)

		// Drawn in a 960 px high space centered on the canvas, scaled to it
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit
		p.push()
		p.scale(unit * 2.2)

		let rects: Rect[] = [
			{ x: -width * 0.5, y: -height * 0.5, w: width, h: height },
		]
		for (let i = 0; i < 180; i++) {
			const r = rects[p.floor(p.random(rects.length * 0.5))]
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
			rects = rects.filter((other) => other !== r)
		}

		const points = rects.map((r) => ({
			x: r.x + r.w * 0.5,
			y: r.y + r.h * 0.5,
		}))
		const triangles = triangulatePoints(points)

		const grounds: Face[] = []
		const buildings: Face[] = []
		const windows: Face[] = []
		const up: Vec3 = [0, 0, 1]

		for (const t of triangles) {
			if (p.random(1) < 0.4) continue
			grounds.push({
				gray: 10,
				normal: up,
				points: t.map((v): Vec3 => [v.x, v.y, 0]),
			})
		}

		for (const t of triangles) {
			if (p.random(1) < 0.4) continue
			const h = p.random(200) * p.random(1)
			const gray = p.random(180, 210)
			const [a, b, c] = t
			const cx = (a.x + b.x + c.x) / 3
			const cy = (a.y + b.y + c.y) / 3
			buildings.push({
				gray,
				normal: up,
				points: t.map((v): Vec3 => [v.x, v.y, h]),
			})
			const wall = (
				u: { x: number; y: number },
				v: { x: number; y: number },
			): Vec3[] => {
				const points: Vec3[] = [
					[u.x, u.y, h],
					[v.x, v.y, h],
					[v.x, v.y, 0],
					[u.x, u.y, 0],
				]
				// Outward normal, away from the triangle center
				let nx = v.y - u.y
				let ny = u.x - v.x
				if (nx * ((u.x + v.x) / 2 - cx) + ny * ((u.y + v.y) / 2 - cy) < 0) {
					nx = -nx
					ny = -ny
				}
				const len = Math.hypot(nx, ny) || 1
				buildings.push({ gray, normal: [nx / len, ny / len, 0], points })
				return points
			}
			const w1 = wall(a, b)
			const w2 = wall(c, b)
			const w3 = wall(a, c)

			if (p.random(1) < 0.4) winwin(w1, 24, 24, windows)
			if (p.random(1) < 0.4) winwin(w2, 20, 20, windows)
			if (p.random(1) < 0.4) winwin(w3, 20, 40, windows)
		}

		p.stroke(0, 20)
		p.strokeWeight(1)
		drawFaces(grounds, p.TRIANGLES)
		drawFaces(
			buildings.filter((f) => f.points.length === 3),
			p.TRIANGLES,
		)
		drawFaces(
			buildings.filter((f) => f.points.length === 4),
			p.QUADS,
		)
		p.noStroke()
		drawFaces(windows, p.QUADS)
		p.pop()
	}

	// Rows of black or white 14 x 14 squares lying flat along a wall
	const winwin = (
		wall: Vec3[],
		sub1: number,
		sub2: number,
		out: Face[],
	): void => {
		const [p1, p2, p3, p4] = wall
		const lerp = (u: Vec3, v: Vec3, t: number): Vec3 => [
			u[0] + (v[0] - u[0]) * t,
			u[1] + (v[1] - u[1]) * t,
			u[2] + (v[2] - u[2]) * t,
		]
		for (let j = 0; j < sub2; j++) {
			const m1 = (j + 0.5) / sub2
			const a1 = lerp(p1, p2, m1)
			const a2 = lerp(p4, p3, m1)
			const ang = Math.atan2(a1[1] - a2[1], a1[0] - a2[0])
			const ca = Math.cos(ang) * 14
			const sa = Math.sin(ang) * 14
			for (let i = 0; i < sub1; i++) {
				const m2 = (i + 0.5) / sub1
				const [x, y, z] = lerp(a1, a2, m2)
				const gray = 255 * p.floor(p.random(2))
				out.push({
					gray,
					normal: [0, 0, 1],
					points: [
						[x, y, z],
						[x + ca, y + sa, z],
						[x + ca - sa, y + sa + ca, z],
						[x - sa, y + ca, z],
					],
				})
			}
		}
	}

	const drawFaces = (
		faces: Face[],
		mode: typeof p.TRIANGLES | typeof p.QUADS,
	): void => {
		if (faces.length === 0) return
		p.beginShape(mode)
		for (const face of faces) {
			p.fill(face.gray)
			p.normal(face.normal[0], face.normal[1], face.normal[2])
			for (const v of face.points) p.vertex(v[0], v[1], v[2])
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ciscity",
	})
}

new p5(sketch)
