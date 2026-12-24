import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas.
const SPACE = 960
// Dark strokes over the dark parts of the mask, then light strokes over the light parts.
const DARK_STROKES = 300000
const STROKES = DARK_STROKES + 100000
const STROKES_PER_FRAME = 20000

/**
 * Brightness (0..1) of a generated bust silhouette: a dark head and
 * shoulders on a light ground. u and v run from 0 to 1 across the mask.
 */
const silhouette = (u: number, v: number): number => {
	const blob = (cx: number, cy: number, rx: number, ry: number): number => {
		const d = Math.sqrt(((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2)
		return Math.min(1, Math.max(0, (1.15 - d) / 0.3))
	}
	const head = blob(0.5, 0.38, 0.17, 0.23)
	const neck = blob(0.5, 0.64, 0.08, 0.12)
	const shoulders = blob(0.5, 1.02, 0.46, 0.3)
	return 0.92 - 0.85 * Math.max(head, neck, shoulders)
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let drawn = 0
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0
	let desRot = 0
	let detRot = 0
	let desCol = 0
	let detCol = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (v: number, alpha: number): p5.Color => {
		v = p.abs(v) % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		const c = p.lerpColor(c1, c2, (v % 1) ** 2)
		c.setAlpha(alpha)
		return c
	}

	const desform = (x: number, y: number): [number, number] => {
		const ang =
			simplexNoise(desAng + x * detAng, desAng + y * detAng) * p.TWO_PI * 2
		const des = simplexNoise(desDes + x * detDes, desDes + y * detDes) * 20
		return [x + p.cos(ang) * des, y + p.sin(ang) * des]
	}

	const vline = (x1: number, y1: number, x2: number, y2: number): void => {
		const cc = p.max(p.floor(p.dist(x1, y1, x2, y2) * 0.2), 2)
		for (let i = 0; i < cc; i++) {
			const v = i / (cc - 1)
			const [x, y] = desform(p.lerp(x1, x2, v), p.lerp(y1, y2, v))
			p.vertex(x, y)
		}
	}

	const setDone = (value: string): void => {
		;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done = value
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		setDone("false")

		p.background(250)

		desAng = p.random(1000)
		detAng = p.random(0.008)
		desDes = p.random(1000)
		detDes = p.random(0.006, 0.001) * 0.5
		desRot = p.random(1000)
		detRot = p.random(0.0008, 0.001)
		desCol = p.random(1000)
		detCol = p.random(0.006, 0.01)

		drawn = 0
		p.loop()
	}

	p.draw = (): void => {
		if (colors.length === 0 || drawn >= STROKES) return
		p.push()
		const view = p.max(p.width, p.height) / SPACE
		p.translate((p.width - SPACE * view) / 2, (p.height - SPACE * view) / 2)
		p.scale(view)
		p.strokeWeight(1 / view)
		p.noFill()

		const end = p.min(drawn + STROKES_PER_FRAME, STROKES)
		for (; drawn < end; drawn++) {
			const x = p.random(-40, SPACE + 40)
			const y = p.random(-40, SPACE + 40)
			const dark = drawn < DARK_STROKES
			// The mask is sampled over its central half horizontally, 80% vertically.
			const u = p.map(x, 0, SPACE, 0.25, 0.74, true)
			const w = p.map(y, 0, SPACE, 0.1, 0.9, true)
			const v = dark ? 1 - silhouette(u, w) : silhouette(u, w)

			const lar = dark ? 20 + v * 30 : 2 + v * 30
			const ang =
				p.noise(desRot + x * detRot, desRot + y * detRot) * p.TWO_PI * 2
			const dx = p.cos(ang) * lar
			const dy = p.sin(ang) * lar

			const alp = 120 * v ** 0.9
			p.stroke(
				getColor(
					p.noise(desCol + x * detCol, desCol + y * detCol) * 5 +
						p.random(1) +
						(dark ? 0 : 2),
					alp,
				),
			)
			p.beginShape()
			vline(x, y, x + dx, y + dy)
			p.endShape()
		}
		p.pop()

		if (drawn >= STROKES) {
			setDone("true")
			p.noLoop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "aure002",
	})
}

new p5(sketch)
