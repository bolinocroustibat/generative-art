import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { type Rgb, rgbaString, toRgb } from "../../helpers/rgbPalette.ts"
import { createTiltProjection } from "../../helpers/tiltProjection.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const SIZE = 960
const RES = 56
const STEPS = 800

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	const project = createTiltProjection(0, 0, SIZE)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		rgb = toRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	// Pushes a point along a direction taken from three simplex noise fields
	const def = (
		x: number,
		y: number,
		z: number,
		det: number,
		amp: number,
	): [number, number, number] => {
		const a1 =
			simplexNoise(x * det, y * det, z * det + seed * 0.02) * p.TWO_PI * 2
		const a2 =
			simplexNoise(x * det, y * det + seed * 0.02, z * det) * p.TWO_PI * 2
		const a = simplexNoise(z * det, y * det, x * det + seed * 0.02) * amp
		return [
			x + Math.cos(a1) * Math.cos(a2) * a,
			y + Math.sin(a1) * Math.cos(a2) * amp,
			z + Math.sin(a2) * a,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(250)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const unit = Math.min(p.width, p.height) / SIZE
		ctx.save()
		ctx.translate(p.width / 2, p.height / 2)
		ctx.scale(unit, unit)

		const cx = SIZE * 0.5
		const cy = SIZE * 0.5
		const da = p.TWO_PI / RES
		const s = SIZE * 0.7
		const amp = 0.98
		const det = p.random(0.0005, 0.0008)
		const aa = p.random(100, 280)
		ctx.lineWidth = 1

		// Fifty-six twisted ribbons from the center, outlined as quad strips
		for (let i = 0; i < RES; i++) {
			const v2 = i / RES
			const a1 = da * i
			const a2 = da * (i + amp)
			ctx.strokeStyle = rgbaString(rgb[p.floor(p.random(rgb.length))], 120)
			let pwr = Math.trunc(p.random(1, 9))
			if (p.random(1) < 0.5) pwr = 1 / pwr
			const side1: [number, number][] = []
			const side2: [number, number][] = []
			for (let j = 0; j < STEPS; j++) {
				const s1 = s * (j / STEPS) ** pwr
				const dm = Math.PI * v2
				const q1 = def(
					cx + Math.cos(a1 + dm) * s1,
					cy + Math.sin(a1 + dm) * s1,
					0,
					det,
					aa,
				)
				const q2 = def(
					cx + Math.cos(a2 + dm) * s1,
					cy + Math.sin(a2 + dm) * s1,
					0,
					det,
					aa,
				)
				const [x1, y1] = project(q1[0] - cx, q1[1] - cy, q1[2])
				const [x2, y2] = project(q2[0] - cx, q2[1] - cy, q2[2])
				side1.push([x1, y1])
				side2.push([x2, y2])
			}
			ctx.beginPath()
			for (let j = 0; j < STEPS; j++) {
				const [x1, y1] = side1[j]
				const [x2, y2] = side2[j]
				// Rung across the ribbon, then both rails to the next rung
				ctx.moveTo(x1, y1)
				ctx.lineTo(x2, y2)
				if (j + 1 < STEPS) {
					ctx.moveTo(x1, y1)
					ctx.lineTo(side1[j + 1][0], side1[j + 1][1])
					ctx.moveTo(x2, y2)
					ctx.lineTo(side2[j + 1][0], side2[j + 1][1])
				}
			}
			ctx.stroke()
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nando",
	})
}

new p5(sketch)
