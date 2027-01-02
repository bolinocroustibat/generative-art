import p5 from "p5"
import {
	curvePoint,
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of pirisporis: the same constellation of glowing discs and wire boxes along a
// loop. The scene is rendered once into a square texture larger than the canvas, then the whole
// constellation swings slowly about the view axis, one way and back. At time 0 it is the still's
// picture; it loops.

// Largest swing about the view axis, in radians
const SWING = 0.4

type Rect = { x: number; y: number; w: number; h: number }
type Vec = { x: number; y: number; z: number }

// Drawn in a 960 x 960 space centered on the origin, scaled to the canvas
const SPACE = 960

// Closed Catmull-Rom loop through the points, sampled by arc length
class Spline {
	points: Vec[]
	dists: number[] = []
	length = 0

	constructor(points: Vec[]) {
		this.points = points
		const res = 10
		const n = points.length
		for (let i = 0; i <= n; i++) {
			let ndis = 0
			let ant = this.getPointLin(i)
			for (let j = 1; j <= res; j++) {
				const act = this.getPointLin(i + j / res)
				ndis += Math.hypot(act.x - ant.x, act.y - ant.y, act.z - ant.z)
				ant = act
			}
			this.dists[i] = this.length
			if (n !== i) this.length += ndis
		}
	}

	getPointLin(value: number): Vec {
		const v = value % this.points.length
		return this.calculatePoint(Math.trunc(v), v % 1)
	}

	getPoint(value: number): Vec {
		const v = (((value % 1) + 1) % 1) * this.length
		let ind = 0
		let antLen = this.dists[0]
		let actLen = this.dists[1]
		while (actLen < v && ind < this.points.length - 1) {
			ind++
			antLen = actLen
			actLen = this.dists[ind + 1]
		}
		const m = actLen === antLen ? 0 : (v - antLen) / (actLen - antLen)
		return this.calculatePoint(ind, m)
	}

	calculatePoint(ind: number, m: number): Vec {
		const ps = this.points.length
		const p1 = this.points[(ind - 1 + ps) % ps]
		const p2 = this.points[(ind + ps) % ps]
		const p3 = this.points[(ind + 1 + ps) % ps]
		const p4 = this.points[(ind + 2 + ps) % ps]
		return {
			x: curvePoint(p1.x, p2.x, p3.x, p4.x, m),
			y: curvePoint(p1.y, p2.y, p3.y, p4.y, m),
			z: curvePoint(p1.z, p2.z, p3.z, p4.z, m),
		}
	}

	getDir(v: number): Vec {
		const a = this.getPoint(v - 0.01)
		const b = this.getPoint(v + 0.01)
		const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }
		const l = Math.hypot(d.x, d.y, d.z) || 1
		return { x: d.x / l, y: d.y / l, z: d.z / l }
	}
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let scene: p5.Framebuffer | null = null
	let direction = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// A square that still covers the canvas when turned
		const side = Math.ceil(Math.hypot(p.width, p.height) / 2) * 2
		if (!scene)
			scene = p.createFramebuffer({ width: side, height: side, density: 1 })
		scene.begin()
		p.blendMode(p.BLEND)
		p.background(0)

		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)

		const fov = p.PI / 4
		const k = p.min(p.width, p.height) / SPACE
		// The projection uses fov while the eye stays at the distance a 60 degree view would use
		const cameraZ = (SPACE * k) / 2 / Math.tan(fov / 2)
		const eyeZ = (SPACE * k) / 2 / Math.tan(p.PI / 6)
		// The taller square sees more at the same scale: its view angle grows with its height
		const sceneFov = 2 * Math.atan((Math.tan(fov / 2) * side) / p.height)
		p.perspective(sceneFov, 1, cameraZ / 10, cameraZ * 10)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)

		p.push()
		p.scale(k)
		p.rotateX(p.random(-0.2, 0.2))
		p.rotateY(p.random(-0.2, 0.2))
		p.rotateZ(p.random(p.TWO_PI))
		p.scale(1.2)

		// Quadtree-like split: each step quarters a rect picked near the start of the list
		const rects: Rect[] = [{ x: 0, y: 0, w: SPACE * 0.6, h: SPACE * 0.6 }]
		for (let i = 0; i < 30; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			const w = r.w * 0.5
			const h = r.h * 0.5
			rects.push({ x: r.x - r.w * 0.25, y: r.y - r.h * 0.25, w, h })
			rects.push({ x: r.x + r.w * 0.25, y: r.y - r.h * 0.25, w, h })
			rects.push({ x: r.x + r.w * 0.25, y: r.y + r.h * 0.25, w, h })
			rects.push({ x: r.x - r.w * 0.25, y: r.y + r.h * 0.25, w, h })
		}

		const points: Vec[] = rects.map((r) => ({
			x: r.x + p.random(-7, 7),
			y: r.y + p.random(-7, 7),
			z: 0,
		}))

		p.noFill()
		p.strokeWeight(0.6)
		p.stroke(120, 80)
		const spline = new Spline(points)
		p.beginShape()
		const steps = points.length * 16
		for (let i = 0; i <= steps; i++) {
			const v = (i / steps) * points.length
			const pt = spline.getPointLin(v)
			p.vertex(pt.x, pt.y, pt.z)
		}
		p.endShape()

		p.blendMode(p.ADD)

		// Clouds of jittered wire boxes around each rect center
		const rot = 0.1 * p.random(0.8, 14)
		for (let i = 0; i < rects.length; i++) {
			const r = rects[i]
			const pt = points[i]
			p.push()
			p.translate(pt.x, pt.y)
			const d = Math.min(r.w, r.h) * 0.8
			const dg = p.floor(p.random(1.6)) * 50
			const db = p.floor(p.random(1.2)) * 20
			for (let j = 0; j < d * 2; j++) {
				p.strokeWeight(p.random(0.1, 0.2))
				p.rotateX(p.random(-rot, rot))
				p.rotateY(p.random(-rot, rot))
				p.rotateZ(p.random(-rot, rot))
				p.stroke(255, 14 + dg, 5 + db, p.random(5, 50))
				p.box(
					r.w * p.random(0.1, 0.2),
					r.h * p.random(0.1, 0.2),
					d * p.random(0.1, 0.2),
				)
				p.stroke(9 + dg, 5 + db, 90, p.random(5, 50))
				if (p.random(1) < 0.4) p.box(r.w, r.h, d)
			}
			p.pop()
		}

		for (let j = 0; j < 2000; j++) {
			const pt = spline.getPoint(p.random(1))
			const c = rcol()
			p.stroke(p.red(c), p.green(c), p.blue(c), p.random(140))
			p.strokeWeight(p.random(2))
			p.point(
				pt.x + p.random(-2, 2) * p.random(1),
				pt.y + p.random(-2, 2) * p.random(1),
				pt.z + p.random(-2, 2) * p.random(1),
			)
		}

		// Small discs facing along the loop
		p.noStroke()
		for (let j = 0; j < 2000; j++) {
			const val = p.random(1)
			const pt = spline.getPoint(val)
			const dir = spline.getDir(val)
			p.push()
			p.translate(pt.x, pt.y, pt.z)
			p.rotateY(Math.atan2(dir.x, dir.z))
			p.rotateX(Math.asin(-dir.y))
			rcol()
			p.random(120)
			p.random(2)
			const c = rcol()
			p.fill(p.red(c), p.green(c), p.blue(c), 120)
			p.ellipse(0, 0, 2, 2)
			p.pop()
		}
		p.pop()
		gl.enable(gl.DEPTH_TEST)
		p.blendMode(p.BLEND)
		scene.end()
		// Which way it swings: drawn after the scene's random calls
		direction = p.random(1) < 0.5 ? -1 : 1
	}

	p.draw = (): void => {
		if (!scene) return
		const phase = loopPhase(p)
		p.background(0)
		p.push()
		p.rotateZ(((1 - Math.cos(phase)) / 2) * SWING * direction)
		p.imageMode(p.CENTER)
		p.image(scene, 0, 0, scene.width, scene.height)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "pirisporis_motion",
	})
}

new p5(sketch)
