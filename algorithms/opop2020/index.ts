import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { packDiscs, spanningTree } from "../../helpers/packedTree.ts"
import {
	paletteRgb,
	type Rgb,
	rgbaString,
	toRgb,
} from "../../helpers/rgbPalette.ts"

// Glowing tubes of added light along a spanning tree of packed discs,
// drawn in a 960 x 960 space centered on the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		rgb = toRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	// Rises to 1 at lim, then falls back to 0
	const cur = (val: number, lim: number, pw1: number, pw2: number): number =>
		val < lim ? (val / lim) ** pw1 : ((val - lim) / (1 - lim)) ** pw2

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const scale = Math.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * scale) / 2, (p.height - SPACE * scale) / 2)
		p.scale(scale)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.globalCompositeOperation = "lighter"

		const bb = -150
		const detSize = p.random(0.007, 0.01) * 0.5
		const points = packDiscs(18000, 360, () => {
			const x = p.random(bb, SPACE - bb)
			const y = p.random(bb, SPACE - bb)
			const nn = cur(p.noise(x * detSize, y * detSize) ** 1.5, 0.5, 0.6, 1.2)
			const s = nn * 360 * p.random(p.random(p.random(1), 1), 1)
			return { x, y, s }
		})

		const detCol = p.random(0.0006)
		const start = Math.floor(p.random(points.length))
		for (const [a, b] of spanningTree(points, start)) {
			const res = Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 3)
			for (let i = 0; i <= res; i++) {
				const val = res === 0 ? 0 : i / res
				const v1 = val ** 0.8
				const v2 = val ** 0.6
				const x = a.x + (b.x - a.x) * v2
				const y = a.y + (b.y - a.y) * v2
				const s = (a.s + (b.s - a.s) * v1) * 1.4
				const alp = 10 * Math.sin(val * Math.PI)
				const dd = 3 * (i % 2)
				const noiCol = p.noise(x * detCol, y * detCol) * rgb.length * 2
				ctx.fillStyle = rgbaString(paletteRgb(rgb, noiCol + dd, 2), alp)
				ctx.beginPath()
				ctx.arc(x, y, s * 0.5, 0, Math.PI * 2)
				ctx.fill()
			}
		}
		ctx.globalCompositeOperation = "source-over"
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "opop2020",
	})
}

new p5(sketch)
