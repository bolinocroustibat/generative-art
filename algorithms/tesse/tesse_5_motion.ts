import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { createLine, wovenQuad } from "../../helpers/tesse.ts"

type Rgb = [number, number, number]

// Moving version of tesse_5: the same woven field of tilted quads. The two skews swing slowly
// back and forth, each on its own phase, so the zigzag undulates, and the noise that colors the
// quads drifts along a small circle, so the colors flow across the field and come back. At
// time 0 it is the still's picture; it loops.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: Rgb[] = []
	let ready = false
	let background = "#000"
	let sw = 1
	let sh = 1
	let ww = 1
	let hh = 1
	let offsetX = 0
	let offsetY = 0
	let aw = 0
	let ah = 0
	let desCol = 0
	let detCol = 0
	let swingW = 0
	let swingH = 0
	let phaseW = 0
	let phaseH = 0
	let flow = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		palette = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// Palette color at position v, blending between neighbouring entries
	const getColor = (v: number): string => {
		const n = palette.length
		const w = Math.abs(v) % n
		const c1 = palette[Math.floor(w) % n]
		const c2 = palette[Math.floor(w + 1) % n]
		const t = w % 1
		return `rgb(${c1[0] + (c2[0] - c1[0]) * t},${c1[1] + (c2[1] - c1[1]) * t},${c1[2] + (c2[2] - c1[2]) * t})`
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rcol()

		sw = p.floor(p.random(6, 16))
		ww = p.width / sw
		sh = p.floor(p.random(6, 16) * 2)
		hh = p.height / sh

		offsetX = p.random(-ww)
		offsetY = p.random(-hh)

		p.noiseDetail(2, 0.5)
		const opts = { detMax: 0.04, ampMin: 0.8, ampMul: 6.6 }
		createLine(p, 0, 0, ww, 0, 2, opts)
		createLine(p, 0, 0, ww, 0, 2, opts)

		p.random(4, 40)
		p.random(1)
		p.random(4, 40)
		p.random(1)
		aw = p.random(0, 1) * p.random(1)
		ah = p.random(0, 1) * p.random(1)

		desCol = p.random(1000)
		detCol = p.random(0.008)

		// Motion only: how far and on which phase each skew swings, and how far the noise drifts
		swingW = p.random(0.04, 0.1)
		swingH = p.random(0.04, 0.1)
		phaseW = p.random(p.TWO_PI)
		phaseH = p.random(p.TWO_PI)
		flow = p.random(0.08, 0.16)
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		const kw = aw + (Math.sin(phase + phaseW) - Math.sin(phaseW)) * swingW
		const kh = ah + (Math.sin(phase + phaseH) - Math.sin(phaseH)) * swingH
		const dx = ww * kw
		const dy = hh * kh
		// The noise is sampled along a circle that starts at the still's point
		const nx = flow * Math.sin(phase)
		const nz = flow * (1 - Math.cos(phase))

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.translate(offsetX, offsetY)
		for (let j = -2; j < sh + 2; j++) {
			for (let i = -2; i < sw + 2; i++) {
				const cx = (i + 0.5) * ww
				const cy = (j + 0.5) * hh
				const v = p.noise(desCol + cx * detCol + nx, desCol + cy * detCol, nz)
				ctx.fillStyle = getColor(v * 20)
				const [a, b, c, d] = wovenQuad(
					i * ww,
					j * hh,
					ww,
					hh,
					dx,
					dy,
					Math.abs(i) % 2 >= 1,
					Math.abs(j) % 2 >= 1 ? -1 : 1,
				)
				ctx.beginPath()
				ctx.moveTo(a.x, a.y)
				ctx.lineTo(b.x, b.y)
				ctx.lineTo(c.x, c.y)
				ctx.lineTo(d.x, d.y)
				ctx.closePath()
				ctx.fill()
			}
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "tesse/tesse_5_motion",
	})
}

new p5(sketch)
