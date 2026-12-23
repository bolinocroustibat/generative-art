import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Box = { x: number; y: number; z: number; w: number; h: number; d: number }
type Vec3 = [number, number, number]

// The original draws translucent outlines in P3D with depth writes disabled, so nothing
// occludes anything. The rectangles are projected with Processing's perspective camera
// and stroked on a 2D canvas, which gives the same picture.
const BASE = 960
const FOV = Math.PI / 3
const EYE_Z = BASE / 2 / Math.tan(FOV / 2)
const NEAR = EYE_Z / 100

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	// Screen pixels per Processing pixel
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)
		unit = p.height / BASE

		const boxes: Box[] = [
			{ x: 0, y: 0, z: 0, w: BASE * 2, h: BASE * 2, d: BASE * 2 },
		]
		const sub = p.floor(p.random(12, 80))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(boxes.length * p.random(0.5)))
			const b = boxes[ind]
			const mw = b.w * 0.5
			const mh = b.h * 0.5
			const md = b.d * 0.5
			for (const [sz, sy, sx] of [
				[-1, -1, -1],
				[-1, -1, 1],
				[-1, 1, 1],
				[-1, 1, -1],
				[1, -1, -1],
				[1, -1, 1],
				[1, 1, 1],
				[1, 1, -1],
			]) {
				boxes.push({
					x: b.x + sx * mw * 0.5,
					y: b.y + sy * mh * 0.5,
					z: b.z + sz * md * 0.5,
					w: mw,
					h: mh,
					d: md,
				})
			}
			boxes.splice(ind, 1)
		}

		// The first outline uses Processing's default stroke, then each box's color carries over
		ctx.lineWidth = 0.8 * unit
		ctx.lineJoin = "miter"
		ctx.strokeStyle = "rgb(0,0,0)"
		for (const b of boxes) {
			// Reading a pixel flushes the canvas; a long backlog of queued strokes stalls Chrome
			ctx.getImageData(0, 0, 1, 1)
			drawBoxOutline(b)
			const cc = p.floor(p.max(3, b.w * p.random(0.1, 0.9)))
			const col = p.color(colors[p.floor(p.random(colors.length))])
			const alpha = p.random(8, 18) / 255
			ctx.strokeStyle = `rgba(${p.red(col)},${p.green(col)},${p.blue(col)},${alpha})`
			for (let j = 1; j < cc; j++) {
				const amp = 0.5
				const v = p.map(j, 0, cc, -amp, amp)
				// rect in the xy plane at depth v
				if (p.random(1) < 0.9) {
					const x0 = b.x - b.w * amp
					const y0 = b.y - b.h * amp
					const z = b.z + v * b.d
					quad([
						[x0, y0, z],
						[x0 + b.w, y0, z],
						[x0 + b.w, y0 + b.h, z],
						[x0, y0 + b.h, z],
					])
				}
				// rect rotated a quarter turn around y: local x runs along -z
				if (p.random(1) < 0.9) {
					const x = b.x + v * b.w
					const y0 = b.y - b.h * amp
					const z0 = b.z + b.d * amp
					quad([
						[x, y0, z0],
						[x, y0, z0 - b.w],
						[x, y0 + b.h, z0 - b.w],
						[x, y0 + b.h, z0],
					])
				}
				// rect rotated a quarter turn around x: local y runs along +z
				if (p.random(1) < 0.9) {
					const x0 = b.x - b.w * 0.5
					const y = b.y + v * b.w
					const z0 = b.z - b.d * 0.5
					quad([
						[x0, y, z0],
						[x0 + b.w, y, z0],
						[x0 + b.w, y, z0 + b.h],
						[x0, y, z0 + b.h],
					])
				}
			}
		}
	}

	const drawBoxOutline = (b: Box): void => {
		const hw = b.w * 0.5
		const hh = b.h * 0.5
		const hd = b.d * 0.5
		const corner = (sx: number, sy: number, sz: number): Vec3 => [
			b.x + sx * hw,
			b.y + sy * hh,
			b.z + sz * hd,
		]
		quad([
			corner(-1, -1, -1),
			corner(1, -1, -1),
			corner(1, 1, -1),
			corner(-1, 1, -1),
		])
		quad([
			corner(-1, -1, 1),
			corner(1, -1, 1),
			corner(1, 1, 1),
			corner(-1, 1, 1),
		])
		ctx.beginPath()
		for (const [sx, sy] of [
			[-1, -1],
			[1, -1],
			[1, 1],
			[-1, 1],
		]) {
			segment(corner(sx, sy, -1), corner(sx, sy, 1))
		}
		ctx.stroke()
	}

	// Strokes a closed quad given in the sketch's model space
	const quad = (points: Vec3[]): void => {
		ctx.beginPath()
		for (let i = 0; i < points.length; i++) {
			segment(points[i], points[(i + 1) % points.length])
		}
		ctx.stroke()
	}

	// Adds a segment to the current path, clipped against the near plane
	const segment = (a: Vec3, b: Vec3): void => {
		// Model space sits at (width / 2, height / 2, -width / 2) in front of the camera
		let za = EYE_Z - (a[2] - BASE * 0.5)
		let zb = EYE_Z - (b[2] - BASE * 0.5)
		let ax = a[0]
		let ay = a[1]
		let bx = b[0]
		let by = b[1]
		if (za < NEAR && zb < NEAR) return
		if (za < NEAR) {
			const t = (NEAR - za) / (zb - za)
			ax += (bx - ax) * t
			ay += (by - ay) * t
			za = NEAR
		} else if (zb < NEAR) {
			const t = (NEAR - zb) / (za - zb)
			bx += (ax - bx) * t
			by += (ay - by) * t
			zb = NEAR
		}
		const sa = (EYE_Z / za) * unit
		const sb = (EYE_Z / zb) * unit
		ctx.moveTo(p.width * 0.5 + ax * sa, p.height * 0.5 + ay * sa)
		ctx.lineTo(p.width * 0.5 + bx * sb, p.height * 0.5 + by * sb)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ba_o",
	})
}

new p5(sketch)
