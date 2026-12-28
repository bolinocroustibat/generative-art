import p5 from "p5"
import {
	type DelaunayPoint,
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

type Point3 = { x: number; y: number; z: number }
type Dot = Point3 & { color: p5.Color; weight: number }
type Corner = { x: number; y: number; z: number; color: p5.Color }

// The largest turn of the scene around the vertical and horizontal axes, in radians
const SWING_Y = 0.28
const SWING_X = 0.14
// Segments in the ring around each dot
const RING_DETAIL = 24

// Moving version of sheldon: the same dotted shell over its flat triangulation, turning gently
// as a whole: a slow swing around the vertical axis with a smaller nod around the horizontal one,
// a quarter turn apart, so the threads between the dots and the mesh shift in depth. Everything
// but the dots is built once, as a model of fills and a model of colored segments. At time 0 it
// is the still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let tilt: [number, number, number] = [0, 0, 0]
	let dots: Dot[] = []
	let mesh: Corner[] = []
	let shards: Corner[] = []
	let threads: Point3[] = []
	let fills: p5.Geometry | null = null
	let strokes: p5.Geometry | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	// Spends the random calls in the still's order and stores what it draws
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		dots = []
		mesh = []
		shards = []
		threads = []

		tilt = [p.random(-0.1, 0.1), p.random(-0.1, 0.1), p.random(-0.1, 0.1)]

		const points: Point3[] = []
		const r = 960 * p.random(0.5, 0.7) * 0.7
		for (let i = 0; i < 200; i++) {
			const a1 = p.random(p.PI)
			const a2 = p.random(p.PI)
			const xx = p.cos(a1) * p.cos(a2) * r
			const yy = p.cos(a1) * p.sin(a2) * r
			const zz = p.sin(a1) * r

			let add = true
			for (const o of points) {
				if (p.dist(xx, yy, zz, o.x, o.y, o.z) < 30) {
					add = false
					break
				}
			}
			if (add) {
				points.push({ x: xx, y: yy, z: zz })
				const color = withAlpha(rcol(), 240)
				dots.push({ x: xx, y: yy, z: zz, color, weight: 4 * p.random(0.2, 4) })
			}
		}

		// The triangulation is 2D: it only uses x and y
		const depth = new Map<DelaunayPoint, number>()
		const flat: DelaunayPoint[] = points.map((q) => {
			const point = { x: q.x, y: q.y }
			depth.set(point, q.z)
			return point
		})
		const triangles = triangulatePoints(flat)
		const z = (q: DelaunayPoint): number => depth.get(q) ?? 0

		for (const t of triangles) {
			for (const q of t) {
				const col = rcol()
				mesh.push({ x: q.x, y: q.y, z: 0, color: withAlpha(col, p.random(30)) })
			}
		}

		for (const t of triangles) {
			if (p.random(1) < 0.9) continue
			const col = rcol()
			const color = withAlpha(col, p.random(20) * p.random(1))
			for (const q of t) shards.push({ x: q.x, y: q.y, z: z(q) * 0.9, color })
		}

		for (const t of triangles) {
			for (const q of t) threads.push({ x: q.x, y: q.y, z: z(q) })
		}

		if (fills) p.freeGeometry(fills)
		fills = p.buildGeometry(drawFills)
		if (strokes) p.freeGeometry(strokes)
		strokes = buildStrokes()
	}

	// The mesh and the shards, in the still's order
	const drawFills = (): void => {
		p.noStroke()
		p.beginShape(p.TRIANGLES)
		for (const c of mesh) {
			p.fill(c.color)
			p.vertex(c.x, c.y)
		}
		p.endShape()

		p.beginShape(p.TRIANGLES)
		for (const c of shards) {
			p.fill(c.color)
			p.vertex(c.x, c.y, c.z)
		}
		p.endShape()
	}

	// The rings around the dots, the mesh's edges and the threads, as segments with their own
	// colors (a built geometry keeps no stroke colors)
	const buildStrokes = (): p5.Geometry => {
		const geometry = new p5.Geometry(1, 1)
		// Not in the p5 typings, read them at runtime
		const colorList: unknown = Reflect.get(geometry, "vertexStrokeColors")
		const edgeList: unknown = Reflect.get(geometry, "edges")
		if (!Array.isArray(colorList) || !Array.isArray(edgeList)) return geometry
		const rgba = (c: p5.Color): number[] => [
			p.red(c) / 255,
			p.green(c) / 255,
			p.blue(c) / 255,
			p.alpha(c) / 255,
		]
		const segment = (a: Point3, b: Point3, color: number[]): void => {
			const first = geometry.vertices.length
			geometry.vertices.push(p.createVector(a.x, a.y, a.z))
			geometry.vertices.push(p.createVector(b.x, b.y, b.z))
			colorList.push(...color, ...color)
			edgeList.push([first, first + 1])
		}

		for (const dot of dots) {
			const color = rgba(dot.color)
			const ring = (k: number): Point3 => {
				const a = (k / RING_DETAIL) * p.TWO_PI
				return {
					x: dot.x + Math.cos(a) * 6,
					y: dot.y + Math.sin(a) * 6,
					z: dot.z,
				}
			}
			for (let k = 0; k < RING_DETAIL; k++) segment(ring(k), ring(k + 1), color)
		}

		const edge = [0, 0, 0, 20 / 255]
		for (let i = 0; i + 2 < mesh.length; i += 3) {
			for (let k = 0; k < 3; k++) {
				segment(mesh[i + k], mesh[i + ((k + 1) % 3)], edge)
			}
		}

		const thread = [0, 0, 0, 4 / 255]
		for (const q of threads) segment(q, { x: q.x, y: q.y, z: 0 }, thread)
		return geometry
	}

	const withAlpha = (col: p5.Color, alpha: number): p5.Color => {
		const c = p.color(p.red(col), p.green(col), p.blue(col))
		c.setAlpha(alpha)
		return c
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	p.draw = (): void => {
		if (dots.length === 0) return
		const loop = loopPhase(p)
		const unit = p.min(p.width, p.height) / 960

		p.background(255)
		p.push()
		p.translate(0, p.height * 0.05, -100 * unit)
		// Both zero at time 0, a quarter turn apart
		p.rotateY(Math.sin(loop) * SWING_Y)
		p.rotateX((Math.cos(loop) - 1) * SWING_X)
		p.rotateX(tilt[0])
		p.rotateY(tilt[1])
		p.rotateZ(tilt[2])
		p.scale(unit)

		for (const dot of dots) {
			p.stroke(dot.color)
			p.strokeWeight(dot.weight * unit)
			p.point(dot.x, dot.y, dot.z)
		}
		// The models carry their own colors
		if (fills) {
			p.noStroke()
			p.fill(255)
			p.model(fills)
		}
		if (strokes) {
			p.noFill()
			p.stroke(0)
			p.strokeWeight(0.8 * unit)
			p.model(strokes)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "sheldon/sheldon_motion",
	})
}

new p5(sketch)
