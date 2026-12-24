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

// Packed dots joined by a spanning tree, each dot trailing a falling wisp,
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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(240)

		const scale = Math.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * scale) / 2, (p.height - SPACE * scale) / 2)
		p.scale(scale)
		const ctx = p.drawingContext as CanvasRenderingContext2D

		const bb = 20
		const detSize = p.random(0.007, 0.01) * 0.4
		const points = packDiscs(120000, 150, () => {
			const x = p.random(bb, SPACE - bb)
			const y = p.random(bb, SPACE - bb)
			const nn = p.noise(x * detSize, y * detSize) ** 1.4
			const s = nn * 150 * p.random(p.random(p.random(1), 1), 1)
			return { x, y, s }
		})

		ctx.strokeStyle = "rgba(0,0,0,0.078)"
		ctx.lineWidth = 1.6
		ctx.lineCap = "round"
		const start = Math.floor(p.random(points.length))
		for (const [a, b] of spanningTree(points, start)) {
			ctx.beginPath()
			ctx.moveTo(a.x, a.y)
			ctx.lineTo(b.x, b.y)
			ctx.stroke()
		}

		for (const pt of points) {
			let x = pt.x
			const col = paletteRgb(rgb, p.random(rgb.length), 1)
			for (let j = 0; j < 60; j++) {
				const val = j / 60
				const y = pt.y + j * 1.2
				x += p.random(-1, 1) * p.random(1)
				ctx.fillStyle = rgbaString(col, 40 * (1 - val))
				ctx.beginPath()
				ctx.arc(x, y, 2.5 * (1 - val), 0, Math.PI * 2)
				ctx.fill()
			}
		}

		ctx.strokeStyle = "rgba(0,0,0,0.039)"
		ctx.lineWidth = 1
		for (const pt of points) {
			ctx.fillStyle = rgbaString(rgb[Math.floor(p.random(rgb.length))])
			ctx.beginPath()
			ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2)
			ctx.fill()
			ctx.stroke()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "popo2020",
	})
}

new p5(sketch)
