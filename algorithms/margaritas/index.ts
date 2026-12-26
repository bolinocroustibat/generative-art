import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulate,
} from "../../helpers/index.ts"

// Daisies scattered on a tilted plane under a blue sky gradient.
// Drawn in a 960 x 960 space, scaled to the canvas. Colors are fixed in code.

type Vertex = { x: number; y: number; z: number; c: p5.Color }

const sketch = (p: p5) => {
	let seed: number
	// Palette: sky top, sky bottom, then the two colors of the flower hearts
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		colors = await getColorPalette()
		generate()
	}

	const deg = (a: number): number => (a * 180) / Math.PI

	// Pushes a flat ellipse (in the local XY plane of m) as triangles
	const pushEllipse = (
		out: Vertex[],
		m: DOMMatrix,
		w: number,
		h: number,
		c: p5.Color,
		segments: number,
	): void => {
		if (segments === 3) {
			// A tiny dot: one triangle is enough
			for (let i = 0; i < 3; i++) {
				const a = (i / 3) * Math.PI * 2
				const pt = m.transformPoint(
					new DOMPoint(Math.cos(a) * w * 0.6, Math.sin(a) * h * 0.6, 0),
				)
				out.push({ x: pt.x, y: pt.y, z: pt.z, c })
			}
			return
		}
		const center = m.transformPoint(new DOMPoint(0, 0, 0))
		let prev: DOMPoint | null = null
		for (let i = 0; i <= segments; i++) {
			const a = (i / segments) * Math.PI * 2
			const pt = m.transformPoint(
				new DOMPoint(Math.cos(a) * w * 0.5, Math.sin(a) * h * 0.5, 0),
			)
			if (prev) {
				out.push({ x: center.x, y: center.y, z: center.z, c })
				out.push({ x: prev.x, y: prev.y, z: prev.z, c })
				out.push({ x: pt.x, y: pt.y, z: pt.z, c })
			}
			prev = pt
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const W = 960
		const k = p.min(p.width, p.height) / W

		p.clear()
		p.resetMatrix()
		// Sky gradient behind everything
		p.push()
		p.ortho(-p.width / 2, p.width / 2, -p.height / 2, p.height / 2, 0, 100000)
		p.noStroke()
		p.beginShape(p.QUADS)
		p.fill(colors[0])
		p.vertex(-p.width / 2, -p.height / 2, -5)
		p.vertex(p.width / 2, -p.height / 2, -5)
		p.fill(colors[1 % colors.length])
		p.vertex(p.width / 2, p.height / 2, -5)
		p.vertex(-p.width / 2, p.height / 2, -5)
		p.endShape()
		p.pop()
		const gl = (p as unknown as { drawingContext: WebGLRenderingContext })
			.drawingContext
		gl.clear(gl.DEPTH_BUFFER_BIT)

		const fov = p.PI / 3
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 100)
		p.camera(0, 0, cameraZ, 0, 0, 0, 0, 1, 0)

		p.push()
		p.translate(0, p.height * 0.2)
		p.scale(k)
		p.rotateX(p.PI * p.random(-0.05, 0.05))
		p.rotateY(p.PI * p.random(-0.05, 0.05))
		p.rotateZ(p.PI * p.random(-0.05, 0.05))
		p.scale(p.random(1, 3))

		const flowers: { x: number; y: number; z: number }[] = []
		for (let i = 0; i < 400; i++) {
			let x = p.random(-1, 1) * W * 0.8
			let y = p.random(-1, 1) * W * 0.8
			let z = p.random(-1, 1) * W * 0.01
			x -= x % 10
			y -= y % 10
			z -= z % 10
			let add = true
			for (const f of flowers) {
				if (p.dist(x, y, z, f.x, f.y, f.z) < 40) {
					add = false
					break
				}
			}
			if (add) flowers.push({ x, y, z })
		}

		const verts: Vertex[] = []
		const orange = p.color(colors[2 % colors.length])
		const yellow = p.color(colors[3 % colors.length])
		for (const f of flowers) {
			const s = p.random(14, 28)
			const base = new DOMMatrix()
				.translateSelf(f.x, f.y, f.z)
				.rotateAxisAngleSelf(1, 0, 0, deg(p.PI * p.random(0.15, 0.3)))
			const r = s * 0.5
			for (let j = 0; j < s * 20; j++) {
				const a1 = p.random(p.PI * 1.5, p.PI * 2.5)
				const a2 = p.random(p.PI)
				const c = p.lerpColor(orange, yellow, p.cos(a1) * p.random(0.8))
				const m = base.translate(
					p.sin(a1) * p.cos(a2) * r,
					p.sin(a1) * p.sin(a2) * r,
					p.cos(a1) * r * 0.2,
				)
				pushEllipse(verts, m, 5, 5, c, 3)
			}

			let sub = 20
			if (p.random(1) < 0.5) sub *= p.floor(p.random(p.random(2), 4) * 2)
			const da = p.TWO_PI / sub
			const a = p.random(p.TWO_PI)
			const dry = p.random(-1, 1) * p.random(0.5, 1)
			for (let j = 0; j < sub; j++) {
				p.random(-1, 1) * p.random(1)
				const c = p.color(p.random(235, 250))
				const m = base
					.rotateAxisAngle(0, 0, 1, deg(a + da * j))
					.translateSelf(s * 0.5, 0, 0)
					.rotateAxisAngleSelf(1, 0, 0, deg(p.random(-0.02, 0.02)))
					.rotateAxisAngleSelf(0, 1, 0, deg(dry + p.random(-0.1, 0.1)))
					.rotateAxisAngleSelf(0, 0, 1, deg(p.random(-0.02, 0.02)))
					.translateSelf(s * 0.5, 0, 0)
				pushEllipse(verts, m, s, s * 0.4, c, 10)
			}
		}

		p.noStroke()
		p.beginShape(p.TRIANGLES)
		for (const v of verts) {
			p.fill(v.c)
			p.vertex(v.x, v.y, v.z)
		}
		p.endShape()

		// Thin web through the first corner of most Delaunay triangles
		p.noFill()
		p.stroke(255, 60)
		p.strokeWeight(1 / k)
		const tris = triangulate(flowers)
		p.beginShape()
		for (const t of tris) {
			if (p.random(1) < 0.8) {
				const v = flowers[t[0]]
				p.vertex(v.x, v.y, v.z)
			}
		}
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "margaritas",
	})
}

new p5(sketch)
