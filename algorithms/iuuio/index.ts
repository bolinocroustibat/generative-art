import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing original rendered at 3250 px; geometry keeps its units
const ORIGINAL_SIZE = 3250
// Time spent building and drawing stacks per frame, in milliseconds
const FRAME_BUDGET = 60
// Stacks merged into one geometry before drawing
const CHUNK = 400

type Stack = {
	x: number
	y: number
	w: number
	h: number
	hh: number
	col: string
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let layer: p5.Framebuffer
	let stacks: Stack[] = []
	let cursor = 0
	let rx = 0
	let rz = 0
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(2)
		// Drawn over several frames into a framebuffer whose depth buffer persists
		layer = p.createFramebuffer({ depth: true })
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / ORIGINAL_SIZE

		rx = p.PI * p.random(0.0, 0.4)
		rz = p.PI * p.random(0.2, 0.4)

		// Recursive split of a plane three times the canvas, in original units
		type Rect = { x: number; y: number; w: number; h: number }
		const rects: Rect[] = [
			{ x: 0, y: 0, w: (p.width / unit) * 3, h: (p.height / unit) * 3 },
		]
		const sub = p.floor(p.random(4, 80000))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			if (r.w < 4 || r.h < 4) continue
			const w1 = r.w * p.random(0.2, 0.8)
			const w2 = r.w - w1
			const h1 = r.h * p.random(0.2, 0.8)
			const h2 = r.h - h1
			rects.push(
				{
					x: r.x - r.w * 0.5 + w1 * 0.5,
					y: r.y - r.h * 0.5 + h1 * 0.5,
					w: w1,
					h: h1,
				},
				{
					x: r.x + r.w * 0.5 - w2 * 0.5,
					y: r.y - r.h * 0.5 + h1 * 0.5,
					w: w2,
					h: h1,
				},
				{
					x: r.x + r.w * 0.5 - w2 * 0.5,
					y: r.y + r.h * 0.5 - h2 * 0.5,
					w: w2,
					h: h2,
				},
				{
					x: r.x - r.w * 0.5 + w1 * 0.5,
					y: r.y + r.h * 0.5 - h2 * 0.5,
					w: w1,
					h: h2,
				},
			)
			rects.splice(ind, 1)
		}

		const det = p.random(0.01)
		const des = p.random(1000)
		stacks = rects.map((r) => {
			const hh =
				p.min(r.w, r.h) *
				p.random(10) *
				p.noise(des + r.x * det, des + r.y * det) ** 1.4
			const col = rcol()
			return { ...r, hh, col }
		})

		cursor = 0
		layer.draw(() => {
			p.clear()
			p.background(0)
		})
		p.background(0)
		setDone("false")
		p.loop()
	}

	p.draw = (): void => {
		if (!layer) return
		if (cursor < stacks.length) {
			const start = performance.now()
			layer.draw(() => {
				while (
					cursor < stacks.length &&
					performance.now() - start < FRAME_BUDGET
				) {
					const end = Math.min(cursor + CHUNK, stacks.length)
					const chunk = stacks.slice(cursor, end)
					const geometry = p.buildGeometry(() => {
						for (const stack of chunk) drawStack(stack)
					})
					applyView()
					p.strokeWeight(p.max(unit, 0.4))
					p.model(geometry)
					p.freeGeometry(geometry)
					cursor = end
				}
			})
		}
		p.background(0)
		p.image(layer, -p.width / 2, -p.height / 2, p.width, p.height)
		if (cursor >= stacks.length && p.isLooping()) {
			p.noLoop()
			setDone("true")
		}
	}

	// Marks the canvas so captures can wait for the complete image
	const setDone = (value: string): void => {
		const canvas = p.drawingContext.canvas
		if (canvas instanceof HTMLCanvasElement) canvas.dataset.done = value
	}

	const applyView = (): void => {
		const span = p.max(p.width, p.height)
		p.ortho(
			-p.width / 2,
			p.width / 2,
			-p.height / 2,
			p.height / 2,
			-span * 20,
			span * 20,
		)
		p.resetMatrix()
		p.translate(0, 0, -2000 * unit)
		p.rotateX(rx)
		p.rotateZ(rz)
		p.scale(unit)
	}

	// A stack of thin slabs every 20 units, as tall as hh
	const drawStack = (r: Stack): void => {
		const cc = r.hh / 20
		const dh = r.hh / cc
		p.stroke(0, 80)
		p.fill(r.col)
		for (let j = 0; j < cc; j++) {
			p.push()
			p.translate(r.x, r.y, dh * j)
			p.box(r.w - 2, r.h - 2, 3)
			p.pop()
		}
	}

	const rcol = (): string => {
		return colors[p.floor(p.random(colors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "iuuio",
	})
}

new p5(sketch)
