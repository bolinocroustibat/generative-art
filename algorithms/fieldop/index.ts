import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Black and white stripes twisted by noise and seen in perspective, drawn in a
// 960 x 960 space scaled to the canvas and projected onto the 2D canvas.
const sketch = (p: p5) => {
	let seed: number
	let detDes = 0
	let detDes2 = 0
	let desDes = 0
	let kkk = 0.001

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const def = (x: number, y: number, z: number): [number, number, number] => {
		const c = 1 + simplexNoise(kkk * x, kkk * y, kkk * z) * 12
		const s = simplexNoise(0, kkk * x, kkk * y) * 0.1
		let qx = c * x + s * z
		let qy = y
		const qz = -s * x + c * z
		const n = (a: number, b: number, w: number) =>
			(p.noise(desDes + a * qx, desDes + a * qy, w) * 2 - 1) * b
		const dx = n(detDes, 120, 777)
		const dy = n(detDes, 120, 333)
		qx += dx
		qy += dy
		const dx2 = n(detDes2, 30, 999)
		const dy2 = n(detDes2, 30, 111)
		qx += dx2
		qy += dy2
		return [qx, qy, qz]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)
		detDes = p.random(0.001)
		detDes2 = p.random(0.001)
		desDes = p.random(10000)
		kkk = p.random(0.0004, 0.012) * 0.4
		const sub = p.floor(p.random(60, 140)) * 12
		const ss = (960 * 1.4) / sub
		p.noiseDetail(3)

		// Default perspective: eye at 480 / tan(PI / 6), the field pushed 200 toward it
		const eyeZ = 480 / Math.tan(p.PI / 6)
		const shift = 200
		const unit = p.max(p.width, p.height) / 960
		const offX = (p.width - 960 * unit) / 2
		const offY = (p.height - 960 * unit) / 2
		const project = (q: [number, number, number]): [number, number] | null => {
			const depth = eyeZ - shift - q[2]
			if (depth < eyeZ / 10) return null
			const f = eyeZ / depth
			return [(480 + q[0] * f) * unit + offX, (480 + q[1] * f) * unit + offY]
		}

		const ctx = p.drawingContext as CanvasRenderingContext2D
		const z = p.random(-200, 200)
		for (let i = -20; i < sub + 20; i++) {
			ctx.fillStyle = ((i + 200) % 2) * 255 ? "#ffffff" : "#000000"
			const path = new Path2D()
			const x1 = (i - sub * 0.5) * ss
			const x2 = x1 + ss
			let prev: [number, number][] | null = null
			for (let j = -480 - 100; j < 480 + 100; j += 2) {
				const a = project(def(x1, j, z))
				const b = project(def(x2, j, z))
				if (a && b) {
					if (prev) {
						path.moveTo(prev[0][0], prev[0][1])
						path.lineTo(prev[1][0], prev[1][1])
						path.lineTo(b[0], b[1])
						path.lineTo(a[0], a[1])
						path.closePath()
					}
					prev = [a, b]
				} else prev = null
			}
			ctx.fill(path)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "fieldop",
	})
}

new p5(sketch)
