import p5 from "p5"
import { createBrushTinter } from "../../helpers/brush2020.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import dienteUrl from "./diente.png?url"

type Disc = { x: number; y: number; z: number }

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let tinted: ReturnType<typeof createBrushTinter>

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		const img = new Image()
		img.src = dienteUrl
		await img.decode()
		tinted = createBrushTinter([img], 256)
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = p.color(colors[Math.floor(v) % n])
		const c2 = p.color(colors[Math.floor(v + 1) % n])
		return p.lerpColor(c1, c2, (v % 1) ** 0.6)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)
		p.push()
		const s = p.max(p.width, p.height) / SPACE
		p.translate((p.width - SPACE * s) / 2, (p.height - SPACE * s) / 2)
		p.scale(s)
		const w = SPACE
		const h = SPACE

		// Large anchor discs snapped to a 30 grid
		const points: Disc[] = []
		for (let i = 0; i < 60; i++) {
			let xx = w * p.random(-0.5, 1.5)
			let yy = h * p.random(-0.5, 1.5)
			xx -= xx % 30
			yy -= yy % 30
			const ss = w * p.random(p.random(0.01, 0.1), 0.6) * 0.4 * p.random(1)
			if (points.every((o) => p.dist(xx, yy, o.x, o.y) >= (ss + o.z) * 0.3))
				points.push({ x: xx, y: yy, z: ss })
		}

		// Small discs that ring the anchors
		for (let i = 0; i < 18000 * 4; i++) {
			const xx = w * p.random(-0.5, 1.5)
			const yy = h * p.random(-0.5, 1.5)
			const ss =
				w * p.random(p.random(0.01, 0.1), 0.6) * 0.06 * p.random(0.2, 1)
			let add = true
			let inRange = false
			for (const o of points) {
				const d = Math.hypot(xx - o.x, yy - o.y)
				if (d < (ss + o.z) * 0.6) {
					add = false
					break
				}
				if (d < (ss + o.z) * 0.8) inRange = true
			}
			if (add && inRange) points.push({ x: xx, y: yy, z: ss })
		}
		rcol()

		// Each disc: a tinted tooth behind three nested dots
		const ctx = p.drawingContext as CanvasRenderingContext2D
		p.noStroke()
		const det = p.random(0.001)
		for (const d of points) {
			const c = rcol()
			const size = d.z * p.random(2.5, 3)
			ctx.drawImage(
				tinted(0, p.red(c), p.green(c), p.blue(c)),
				d.x - size / 2,
				d.y - size / 2,
				size,
				size,
			)
			p.fill(getColor(p.noise(d.x * det, d.y * det) * colors.length))
			p.ellipse(d.x, d.y, d.z * 2, d.z * 2)
			p.fill(rcol())
			p.ellipse(d.x, d.y, d.z * 0.4, d.z * 0.4)
			p.fill(rcol())
			p.ellipse(d.x, d.y, d.z * 0.12, d.z * 0.12)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tano",
	})
}

new p5(sketch)
