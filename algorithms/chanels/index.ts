import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960
// The squares sit on a plane 200 units in front of a perspective camera at
// (SPACE / 2) / tan(PI / 6), which enlarges them around the center
const EYE_Z = SPACE / 2 / Math.tan(Math.PI / 6)
const ZOOM = EYE_Z / (EYE_Z - 200)

const sketch = (p: p5) => {
	let seed: number
	let rgb: [number, number, number][] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		const colors = await getColorPalette()
		rgb = colors.map((hex): [number, number, number] => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rgba = (alpha: number): string => {
		const [r, g, b] = rgb[p.floor(p.random(rgb.length))]
		return `rgba(${r}, ${g}, ${b}, ${alpha / 255})`
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		ctx.globalCompositeOperation = "source-over"
		ctx.fillStyle = "#000"
		ctx.fillRect(0, 0, p.width, p.height)

		const rects: Rect[] = [{ x: 0, y: 0, w: SPACE * 2.8, h: SPACE * 2.8 }]
		for (let i = 0; i < 28000; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			if (r.w < 4 || r.h < 4) continue
			const w = r.w * 0.5
			const h = r.h * 0.5
			rects.push({ x: r.x - r.w * 0.25, y: r.y - r.h * 0.25, w, h })
			rects.push({ x: r.x + r.w * 0.25, y: r.y - r.h * 0.25, w, h })
			rects.push({ x: r.x + r.w * 0.25, y: r.y + r.h * 0.25, w, h })
			rects.push({ x: r.x - r.w * 0.25, y: r.y + r.h * 0.25, w, h })
			rects.splice(ind, 1)
		}

		// Colors add up where the doubled squares overlap
		ctx.globalCompositeOperation = "lighter"
		ctx.translate(p.width / 2, p.height / 2)
		const scale = (p.min(p.width, p.height) / SPACE) * ZOOM
		ctx.scale(scale, scale)
		ctx.lineWidth = 1
		for (const r of rects) {
			ctx.fillStyle = rgba(80)
			ctx.strokeStyle = rgba(20)
			ctx.fillRect(r.x - r.w, r.y - r.h, r.w * 2, r.h * 2)
			ctx.strokeRect(r.x - r.w, r.y - r.h, r.w * 2, r.h * 2)
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "chanels",
	})
}

new p5(sketch)
