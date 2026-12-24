import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		rgb = paletteToRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	// Noise displacement of a point
	const def = (
		x: number,
		y: number,
		det: number,
		amp: number,
	): [number, number] => {
		const a1 = simplexNoise(x * det, y * det, seed * 0.02) * p.TAU * 2
		const a2 = simplexNoise(x * det, y * det + seed * 0.02, 0) * p.TAU * 2
		const a = simplexNoise(0, y * det, x * det + seed * 0.02) * amp
		return [
			x + Math.cos(a1) * Math.cos(a2) * a,
			y + Math.sin(a1) * Math.cos(a2) * amp,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)

		const detAng = p.random(0.002)
		const detCol = p.random(0.002)
		const det = p.random(0.001)
		const ang = p.random(200)

		// A dense field of thin bars, displaced and colored by noise
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const s = p.max(p.width, p.height) / SPACE
		ctx.save()
		ctx.lineWidth = 0.3
		for (let j = -80; j < SPACE + 80; j += 2.5) {
			for (let i = -80; i < SPACE + 80; i += 2.5) {
				const [x, y] = def(i, j, det, ang)
				const amp = simplexNoise(i * detAng, j * detAng, seed * 0.02) * 120
				const c = gradientColor(
					rgb,
					p.noise(i * detCol, j * detCol) * 8 + p.random(1) * p.random(1),
					0.6,
				)
				const alpha = p.random(200) / 255
				const w = p.random(1.6, 2)
				ctx.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
				ctx.strokeStyle = `rgba(0,0,0,${alpha})`
				drawBar(ctx, s, x, y, ang, w, amp)
			}
		}
		ctx.restore()
	}

	const drawBar = (
		ctx: CanvasRenderingContext2D,
		s: number,
		x: number,
		y: number,
		ang: number,
		w: number,
		h: number,
	): void => {
		const d = p.pixelDensity()
		const ox = (p.width - SPACE * s) / 2
		const oy = (p.height - SPACE * s) / 2
		const c = Math.cos(ang) * s * d
		const sn = Math.sin(ang) * s * d
		ctx.setTransform(c, sn, -sn, c, (ox + x * s) * d, (oy + y * s) * d)
		ctx.beginPath()
		ctx.rect(-w / 2, -h / 2, w, h)
		ctx.fill()
		ctx.stroke()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "vovo",
	})
}

new p5(sketch)
