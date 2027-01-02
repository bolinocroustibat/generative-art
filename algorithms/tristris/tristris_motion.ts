import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"
import { rgbaString } from "../../helpers/rgbPalette.ts"

// Moving version of tristris: the same thousand overlapping triangles. Every noise sample that
// places a corner is shifted along a small circle in noise space, so the triangles fold, stretch
// and flow together. At time 0 it is the still's picture; it loops.

// Radius of the circle in noise units: small, for a slow flow
const FLOW = 0.06

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let fills: string[] = []
	let det = 0
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		rgb = paletteToRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		det = p.random(0.1) * p.random(p.random(1))
		const desCol = p.random(0.1)
		fills = []
		for (let i = 0; i < 1000; i++) {
			fills.push(rgbaString(gradientColor(rgb, i * desCol, 1.8)))
		}
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		const ox = FLOW * Math.sin(phase)
		const oz = FLOW * (1 - Math.cos(phase))
		p.clear()
		p.background(200)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const w = p.width
		const h = p.height
		const n = (x: number, y: number): number => p.noise(x + ox, y, oz) * 2 - 0.5
		for (let i = 0; i < 1000; i++) {
			const d = i * det
			ctx.fillStyle = fills[i]
			ctx.beginPath()
			ctx.moveTo(n(d, d) * w, n(d + 500, d) * h)
			ctx.lineTo(n(d, d + 200) * w, n(d, d) * h)
			ctx.lineTo(n(d, d + 500) * w, n(d + 200, d) * h)
			ctx.closePath()
			ctx.fill()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "tristris/tristris_motion",
	})
}

new p5(sketch)
