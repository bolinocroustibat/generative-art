import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
// Points on a sphere are projected in perspective and added light on light into a
// pixel buffer, a few thousand strands per frame.
const SPACE = 960
const STRANDS = 22000
const RADIUS = 1000
const FRAME_BUDGET = 40

type Ring = { x: number; y: number; z: number; color: p5.Color; size: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgb: [number, number, number][] = []
	let ctx: CanvasRenderingContext2D
	let buffer: Float32Array = new Float32Array(0)
	let rings: Ring[] = []
	let strand = 0
	let detCol = 0
	let shiftZ = 0
	let focal = 0
	let near = 0
	let far = 0
	let rotation: number[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgb = colors.map((hex): [number, number, number] => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): [number, number, number] =>
		rgb[p.floor(p.random(rgb.length))]

	const getColor = (value: number): [number, number, number] => {
		const v = Math.abs(value) % rgb.length
		const c1 = rgb[Math.floor(v) % rgb.length]
		const c2 = rgb[Math.floor(v + 1) % rgb.length]
		const t = (v % 1) ** 2.8
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	// Rotation matrix for rotateX(a), then rotateY(b), then rotateZ(c)
	const rotationMatrix = (a: number, b: number, c: number): number[] => {
		const rx = [
			1,
			0,
			0,
			0,
			Math.cos(a),
			-Math.sin(a),
			0,
			Math.sin(a),
			Math.cos(a),
		]
		const ry = [
			Math.cos(b),
			0,
			Math.sin(b),
			0,
			1,
			0,
			-Math.sin(b),
			0,
			Math.cos(b),
		]
		const rz = [
			Math.cos(c),
			-Math.sin(c),
			0,
			Math.sin(c),
			Math.cos(c),
			0,
			0,
			0,
			1,
		]
		const mul = (m: number[], n: number[]): number[] => {
			const out: number[] = []
			for (let i = 0; i < 3; i++) {
				for (let j = 0; j < 3; j++) {
					out.push(
						m[i * 3] * n[j] + m[i * 3 + 1] * n[3 + j] + m[i * 3 + 2] * n[6 + j],
					)
				}
			}
			return out
		}
		return mul(mul(rx, ry), rz)
	}

	// Projects a point of the rotated sphere to the 960 space; null when clipped
	const project = (
		x: number,
		y: number,
		z: number,
	): { x: number; y: number } | null => {
		const m = rotation
		const wx = m[0] * x + m[1] * y + m[2] * z
		const wy = m[3] * x + m[4] * y + m[5] * z
		const wz = m[6] * x + m[7] * y + m[8] * z + shiftZ
		const eyeZ = SPACE / 2 / Math.tan(Math.PI / 6)
		const depth = eyeZ - wz
		if (depth < near || depth > far) return null
		return {
			x: SPACE / 2 + (wx * focal) / depth,
			y: SPACE / 2 + (wy * focal) / depth,
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		p.background(0)

		const fov = p.PI / p.random(1.6, 2.4)
		focal = SPACE / 2 / Math.tan(fov / 2)
		near = focal / 10
		far = focal * 10
		shiftZ = p.random(-800)
		rotation = rotationMatrix(
			p.random(p.TWO_PI),
			p.random(p.TWO_PI),
			p.random(p.TWO_PI),
		)
		detCol = p.random(0.001) * 0.5

		const density = p.pixelDensity()
		buffer = new Float32Array(p.width * density * p.height * density * 3)
		rings = []
		strand = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (strand >= STRANDS) {
			if (p.isLooping()) {
				p.noLoop()
				drawRings()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const density = p.pixelDensity()
		const k = (p.min(p.width, p.height) / SPACE) * density
		const bw = p.width * density
		const bh = p.height * density
		const ox = (bw - SPACE * k) / 2
		const oy = (bh - SPACE * k) / 2

		const start = performance.now()
		while (strand < STRANDS && performance.now() - start < FRAME_BUDGET) {
			let col = rcol()
			const r1 = p.random(10000)
			let x = 0
			let y = 0
			let z = 0
			let dx = 0
			let dy = 0
			let dz = 0
			const alp = p.random(100, 200) * 0.5
			const maxAmp = p.random(100) * p.random(1)
			const cc = p.floor(p.random(400))
			for (let i = 0; i < cc; i++) {
				const a1 = p.noise(i * 0.0002, r1) * p.PI
				const a2 = p.noise(strand, i * 0.0002) * p.TWO_PI
				x = Math.cos(a1) * Math.cos(a2) * RADIUS
				y = Math.sin(a1) * Math.cos(a2) * RADIUS
				z = Math.sin(a2) * RADIUS
				const noiCol = simplexNoise(detCol * x, detCol * y, detCol * z)
				col = getColor(noiCol * 5)
				const amp = Math.cos(x) * Math.sin(y) * Math.tan(z) * maxAmp
				dx = p.noise(noiCol * x) * amp
				dy = p.noise(noiCol * y) * amp
				dz = p.noise(noiCol * z) * amp
				const q = project(x + dx, y + dy, z + dz)
				if (!q) continue
				const weight = p.map(i, 0, 1000, 1, 2)
				const size = Math.max(1, Math.round(weight * density))
				const a = alp / 255
				const cr = (col[0] / 255) * a
				const cg = (col[1] / 255) * a
				const cb = (col[2] / 255) * a
				const x0 = Math.floor(ox + q.x * k - size / 2)
				const y0 = Math.floor(oy + q.y * k - size / 2)
				for (let v = y0; v < y0 + size; v++) {
					if (v < 0 || v >= bh) continue
					for (let u = x0; u < x0 + size; u++) {
						if (u < 0 || u >= bw) continue
						const idx = (v * bw + u) * 3
						buffer[idx] += cr
						buffer[idx + 1] += cg
						buffer[idx + 2] += cb
					}
				}
			}
			if (p.random(1) < 0.1) {
				rings.push({
					x: x + dx,
					y: y + dy,
					z: z + dz,
					color: p.color(col[0], col[1], col[2], p.random(200)),
					size: p.random(20, 100),
				})
			}
			strand++
		}

		p.loadPixels()
		const px = p.pixels
		for (let i = 0, j = 0; i < buffer.length; i += 3, j += 4) {
			px[j] = buffer[i] * 255
			px[j + 1] = buffer[i + 1] * 255
			px[j + 2] = buffer[i + 2] * 255
			px[j + 3] = 255
		}
		p.updatePixels()
	}

	// Circles lying in the rotated plane, with a white dot in the middle
	const drawRings = (): void => {
		const k = p.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)
		p.blendMode(p.ADD)
		for (const ring of rings) {
			const outline: { x: number; y: number }[] = []
			let clipped = false
			for (let i = 0; i < 32; i++) {
				const a = (i / 32) * p.TWO_PI
				const r = ring.size / 2
				// The circle is in the local XY plane after the rotation
				const lx = Math.cos(a) * r
				const ly = Math.sin(a) * r
				const q = project(ring.x + lx, ring.y + ly, ring.z)
				if (!q) {
					clipped = true
					break
				}
				outline.push(q)
			}
			if (clipped) continue
			p.noFill()
			p.stroke(ring.color)
			p.strokeWeight(1.4)
			p.beginShape()
			for (const q of outline) p.vertex(q.x, q.y)
			p.endShape(p.CLOSE)
			const c = project(ring.x, ring.y, ring.z)
			if (c) {
				p.noStroke()
				p.fill(255, 140)
				p.ellipse(c.x, c.y, 3, 3)
			}
		}
		p.pop()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "dadatata",
	})
}

new p5(sketch)
