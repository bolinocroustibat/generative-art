import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }
type V3 = [number, number, number]

// Drawn in a 960 x 960 space centered on the origin, scaled to the canvas
const SPACE = 960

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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const fov = p.PI / 1.4
		const k = p.min(p.width, p.height) / SPACE
		// The projection uses fov while the eye stays at the distance a 60 degree view would use
		const cameraZ = (SPACE * k) / 2 / Math.tan(fov / 2)
		const eyeZ = (SPACE * k) / 2 / Math.tan(p.PI / 6)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 100)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)

		p.push()
		p.ambientLight(60, 40, 30)
		p.directionalLight(255, 255, 255, 0.3, 0, -1)
		p.scale(k)
		const mr = p.random(0.3)
		p.translate(0, 0, 300)
		p.rotateX(p.random(-mr, mr))
		p.rotateY(p.random(-mr, mr))
		p.rotateZ(p.random(p.TWO_PI))
		p.scale(1.3)

		// Quadtree split of a large square, replacing each split rect by its four quarters
		const rects: Rect[] = [{ x: 0, y: 0, w: SPACE * 2.8, h: SPACE * 2.8 }]
		for (let i = 0; i < 800; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			if (r.w < 4 || r.h < 4) continue
			const w = r.w * 0.5
			const h = r.h * 0.5
			rects.push({ x: r.x - r.w * 0.25, y: r.y - r.h * 0.25, w, h })
			rects.push({ x: r.x + r.w * 0.25, y: r.y - r.h * 0.25, w, h })
			rects.push({ x: r.x + r.w * 0.25, y: r.y + r.h * 0.25, w, h })
			rects.push({ x: r.x - r.w * 0.25, y: r.y + r.h * 0.25, w, h })
			rects.splice(ind, 1)
		}

		// Every outline in this local frame is a pure translation, so they share one line batch
		const lines: V3[] = []
		const seg = (a: V3, b: V3): void => {
			lines.push(a, b)
		}
		const wireBox = (
			cx: number,
			cy: number,
			cz: number,
			w: number,
			h: number,
			d: number,
		): void => {
			const xs = [cx - w / 2, cx + w / 2]
			const ys = [cy - h / 2, cy + h / 2]
			const zs = [cz - d / 2, cz + d / 2]
			for (const y of ys) for (const z of zs) seg([xs[0], y, z], [xs[1], y, z])
			for (const x of xs) for (const z of zs) seg([x, ys[0], z], [x, ys[1], z])
			for (const x of xs) for (const y of ys) seg([x, y, zs[0]], [x, y, zs[1]])
		}
		const square = (cx: number, cy: number, cz: number, s: number): void => {
			const a = s / 2
			seg([cx - a, cy - a, cz], [cx + a, cy - a, cz])
			seg([cx + a, cy - a, cz], [cx + a, cy + a, cz])
			seg([cx + a, cy + a, cz], [cx - a, cy + a, cz])
			seg([cx - a, cy + a, cz], [cx - a, cy - a, cz])
		}

		// Truncated pyramids, all faces in one lit batch
		const faces: { quad: V3[]; color: p5.Color }[] = []
		const piras = (
			ox: number,
			oy: number,
			w: number,
			d: number,
			aw: number,
			ah: number,
			color: p5.Color,
		): void => {
			const mw = w * 0.5
			const mh = w * 0.5
			const b: V3[] = [
				[-mw, -mh, 0],
				[mw, -mh, 0],
				[mw, mh, 0],
				[-mw, mh, 0],
			]
			const t: V3[] = [
				[-mw * aw, -mh * ah, d],
				[mw * aw, -mh * ah, d],
				[mw * aw, mh * ah, d],
				[-mw * aw, mh * ah, d],
			]
			const quads: V3[][] = [
				b,
				[b[0], b[1], t[1], t[0]],
				[b[1], b[2], t[2], t[1]],
				[b[2], b[3], t[3], t[2]],
				[b[3], b[0], t[0], t[3]],
				t,
			]
			for (const q of quads) {
				const quad = q.map((v): V3 => [v[0] + ox, v[1] + oy, v[2]])
				faces.push({ quad, color })
				for (let k = 0; k < 4; k++) seg(quad[k], quad[(k + 1) % 4])
			}
		}

		p.strokeWeight(0.8)
		p.stroke(0, 50)
		for (const r of rects) {
			const aw = 0.4 + p.floor(p.random(2)) * 0.6
			const ah = 0.4 + p.floor(p.random(2)) * 0.6
			const d = Math.min(r.w, r.h, 200)
			wireBox(r.x, r.y, 0, r.w, r.h, d)
			const col = rcol()
			p.fill(col)
			piras(r.x, r.y, r.w, d, aw, ah, col)
			p.push()
			p.translate(r.x, r.y)
			p.box(r.w * p.random(0.01, 0.02), r.h * 0.98, d * 0.98)
			p.box(r.w * 0.98, r.h * p.random(0.01, 0.02), d * 0.98)
			p.translate(0, 0, d + d * 0.02)
			p.box(r.w * aw * 0.9, r.h * ah * 0.9, d * 0.04)
			p.translate(0, 0, d * 0.12)
			p.box(d * 0.04, d * 0.04, d * 0.2)
			p.pop()
		}

		p.noStroke()
		p.beginShape(p.TRIANGLES)
		for (const { quad, color } of faces) {
			const [a, b, c] = quad
			const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
			const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
			p.normal(
				u[1] * v[2] - u[2] * v[1],
				u[2] * v[0] - u[0] * v[2],
				u[0] * v[1] - u[1] * v[0],
			)
			p.fill(color)
			for (const k of [0, 1, 2, 0, 2, 3])
				p.vertex(quad[k][0], quad[k][1], quad[k][2])
		}
		p.endShape()

		// Antennas: a grid, a mast, a tiny black cube and a crosshair on top of each block
		p.stroke(0, 50)
		p.fill(0)
		for (const r of rects) {
			const d = Math.min(r.w, r.h, 200)
			const z = d * 1.14
			const gw = d * 0.3
			for (let i = 0; i <= 10; i++) {
				const v = i / 10 - 0.5
				seg(
					[r.x - gw * 0.5, r.y + gw * v, z],
					[r.x + gw * 0.5, r.y + gw * v, z],
				)
				seg(
					[r.x + gw * v, r.y - gw * 0.5, z],
					[r.x + gw * v, r.y + gw * 0.5, z],
				)
			}
			seg([r.x, r.y, z], [r.x, r.y, z + 40])
			const top = z + 40
			p.push()
			p.translate(r.x, r.y, top)
			p.box(1)
			p.pop()
			seg([r.x - 4, r.y, top], [r.x + 4, r.y, top])
			seg([r.x, r.y - 4, top], [r.x, r.y + 4, top])
			const mm = Math.min(Math.min(r.w, r.h) * 0.5, 8)
			square(r.x, r.y, top, mm)
			square(r.x, r.y, top, mm * 1.8)
		}

		p.noFill()
		p.beginShape(p.LINES)
		for (const v of lines) p.vertex(v[0], v[1], v[2])
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pirisporisto",
	})
}

new p5(sketch)
