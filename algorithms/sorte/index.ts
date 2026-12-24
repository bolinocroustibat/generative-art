import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { hexToRgb, PointBatch } from "../../helpers/pointBatch.ts"

// A dense grid of tiny discs lifted toward the viewer by noise and tilted by simplex
// angles. Each cell splits into red, green and blue discs pushed apart by their own noise
// fields and added together. Drawn in a 960 x 960 space seen in perspective, scaled to
// the canvas; the discs are round points the size of their projected diameter.

const sketch = (p: p5) => {
	let seed: number
	let colors: [number, number, number][] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = (await getColorPalette()).map(hexToRgb)
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): [number, number, number] => {
		const v = Math.abs(value) % colors.length
		const c1 = colors[Math.floor(v) % colors.length]
		const c2 = colors[Math.floor(v + 1) % colors.length]
		const t = (v % 1) ** 1.1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const scale = p.min(p.width, p.height) / 960
		const spaceW = p.width / scale
		const spaceH = p.height / scale
		const density = p.pixelDensity()

		const ss = 960 / 420
		const cols = Math.ceil(spaceW / ss)
		const rows = Math.ceil(spaceH / ss)
		const left = (spaceW - cols * ss) / 2
		const top = (spaceH - rows * ss) / 2

		const det = p.random(0.008, 0.01) * 0.2
		const amp = 4.6
		const detAng = p.random(0.006, 0.01) * 0.05
		const detDes = p.random(0.006, 0.01) * 0.06
		const detA1 = p.random(0.008, 0.01) * 0.04
		const detA2 = p.random(0.008, 0.01) * 0.04
		const detCol1 = p.random(0.006, 0.01) * 0.1
		// Unused second color frequency, kept for the random sequence
		p.random(0.006, 0.01)
		const fields = Array.from(
			{ length: 6 },
			() => p.random(0.006, 0.01) * 0.3 * amp,
		)

		// Perspective camera on the center of the space, 60 degree field of view
		const cameraZ = spaceH / 2 / Math.tan(Math.PI / 6)
		const cx = spaceW / 2
		const cy = spaceH / 2

		const gl = p.drawingContext as WebGLRenderingContext
		const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
		const batch = new PointBatch(gl, identity, "add")

		const s = ss * 0.9
		const ddd = s * 0.8
		const alpha = 250
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				let xx = left + ss * (i + 0.5)
				let yy = top + ss * (j + 0.5)
				let ang = p.noise(xx * detAng, yy * detAng) * p.TWO_PI * 5
				let des = p.noise(xx * detDes, yy * detDes) * 22
				xx += Math.cos(ang) * des
				yy += Math.sin(ang) * des
				const dd = p.noise(xx * det, yy * det) * 320
				const a1 = simplexNoise(xx * detA1, yy * detA1) * p.TWO_PI * 2
				const a2 = simplexNoise(xx * detA2, yy * detA2) * p.TWO_PI * 2
				const c1 = Math.cos(a1)
				const s1 = Math.sin(a1)
				const c2 = Math.cos(a2)
				const s2 = Math.sin(a2)
				const col = getColor(p.noise(xx * detCol1, yy * detCol1) * 20)
				const dx = p.random(-0.1, 0.1) * 0.8
				const dy = p.random(-0.1, 0.1) * 0.8
				for (let channel = 0; channel < 3; channel++) {
					const fa = fields[channel * 2]
					const fd = fields[channel * 2 + 1]
					ang = p.noise(xx * fa, yy * fa) * p.TWO_PI * 2
					des = p.noise(xx * fd, yy * fd) * ddd
					// Offset in the disc's tilted plane
					const ox = dx + Math.cos(ang) * des
					const oy = dy + Math.sin(ang) * des
					const rx = ox * c2
					const rz = -ox * s2
					const wy = yy + oy * c1 - rz * s1
					const wz = dd + oy * s1 + rz * c1
					const wx = xx + rx
					const f = cameraZ / (cameraZ - wz)
					const sx = cx + (wx - cx) * f
					const sy = cy + (wy - cy) * f
					batch.add(
						(sx / spaceW) * 2 - 1,
						1 - (sy / spaceH) * 2,
						0,
						Math.max(1, s * f * scale * density),
						channel === 0 ? col[0] : 0,
						channel === 1 ? col[1] : 0,
						channel === 2 ? col[2] : 0,
						alpha,
					)
				}
			}
		}
		batch.flush()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "sorte",
	})
}

new p5(sketch)
