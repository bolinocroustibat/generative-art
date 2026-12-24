import p5 from "p5"
import { createBrushTinter } from "../../helpers/brush2020.ts"
import {
	curvePoint,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	paletteRgb,
	type Rgb,
	rgbaString,
	toRgb,
} from "../../helpers/rgbPalette.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960
const SPRITE = 128
// Time spent drawing blossoms per frame, in milliseconds
const FRAME_BUDGET = 50

const WATER = ["#BB9987", "#A098A9", "#96802C", "#617E7B", "#383413", "#101E16"]

type Bloom = { x: number; y: number; z: number }

// Sixteen white blossoms with four to six soft petals, one per sprite
const makeSprites = (): HTMLCanvasElement[] => {
	const sprites: HTMLCanvasElement[] = []
	for (let n = 0; n < 16; n++) {
		const canvas = document.createElement("canvas")
		canvas.width = SPRITE
		canvas.height = SPRITE
		const ctx = canvas.getContext("2d")
		if (ctx) {
			const petals = 4 + (n % 3)
			const len = SPRITE * (0.22 + 0.04 * (n % 4))
			const wide = SPRITE * (0.1 + 0.02 * Math.floor(n / 4))
			ctx.translate(SPRITE / 2, SPRITE / 2)
			ctx.rotate(n * 0.7)
			for (let i = 0; i < petals; i++) {
				ctx.rotate((Math.PI * 2) / petals)
				const g = ctx.createRadialGradient(
					0,
					-len * 0.5,
					0,
					0,
					-len * 0.5,
					len * 0.6,
				)
				g.addColorStop(0, "rgba(255,255,255,1)")
				g.addColorStop(0.7, "rgba(255,255,255,0.85)")
				g.addColorStop(1, "rgba(255,255,255,0)")
				ctx.fillStyle = g
				ctx.beginPath()
				ctx.ellipse(0, -len * 0.5, wide, len * 0.55, 0, 0, Math.PI * 2)
				ctx.fill()
			}
		}
		sprites.push(canvas)
	}
	return sprites
}

const sketch = (p: p5) => {
	let seed: number
	let petalos: Rgb[] = []
	let water: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let tint: ReturnType<typeof createBrushTinter>
	let blooms: Bloom[] = []
	let cursor = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		petalos = toRgb(p, await getColorPalette())
		water = toRgb(p, WATER)
		tint = createBrushTinter(makeSprites(), SPRITE)
		seed = p.floor(p.random(999999))
		generate()
	}

	// Colors are rounded so tinted sprites can be reused
	const q = (v: number): number => Math.round(v / 8) * 8

	const place = (): void => {
		const unit = Math.max(p.width, p.height) / SIZE
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.scale(p.pixelDensity(), p.pixelDensity())
		ctx.translate((p.width - SIZE * unit) / 2, (p.height - SIZE * unit) / 2)
		ctx.scale(unit, unit)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(10)
		place()

		// Blurry water made of large translucent discs
		const detCol = p.random(0.01, 0.005) * 0.2
		for (let i = 0; i < 100000; i++) {
			const x = p.random(SIZE) * p.random(0.8, 1.1)
			const y = p.random(SIZE) * p.random(1.1)
			const v = p.noise(x * detCol, y * detCol) * water.length * 2 + p.random(1)
			ctx.fillStyle = rgbaString(paletteRgb(water, v, 0.5), 40)
			ctx.beginPath()
			ctx.arc(x, y, 20, 0, Math.PI * 2)
			ctx.fill()
		}

		blooms = []
		for (let i = 0; i < 100; i++) {
			const xx = p.lerp(p.random(0.1, 0.9), 0.7, p.random(0.4)) * SIZE
			const yy = SIZE * p.lerp(p.random(0.15, 0.65), 0.3, p.random(0.5))
			const ss = p.random(100, 200) * p.random(0.4, 1)
			blooms.push({ x: xx, y: yy, z: ss })
		}

		// A few stems from a common root
		const cx = SIZE * 0.55
		const cy = SIZE * 0.9
		ctx.strokeStyle = "#000"
		for (const b of blooms) {
			if (p.random(1) < 0.9) continue
			ctx.lineWidth = p.random(1, 4)
			const ax = cx + p.random(-100, 100)
			const ay = cy + p.random(-200, 200)
			const dx = b.x + p.random(-100, 100)
			const dy = b.y - p.random(400, 700)
			ctx.beginPath()
			for (let t = 0; t <= 40; t++) {
				const x = curvePoint(ax, cx, b.x, dx, t / 40)
				const y = curvePoint(ay, cy, b.y, dy, t / 40)
				if (t === 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
			}
			ctx.stroke()
		}

		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// One cluster of blossoms per step
	const drawBloom = (b: Bloom): void => {
		const r = b.z * 0.5
		const ic = Math.trunc(p.random(petalos.length))
		const cc = Math.trunc(Math.PI * r * r * 0.5)
		for (let k = 0; k < cc; k++) {
			const a = p.random(p.TWO_PI)
			const d = p.random(r) * p.random(0.6, 1)
			const s = b.z * p.random(0.02, 0.05)
			const x = b.x + Math.cos(a) * d * 1.1
			const y = b.y + Math.sin(a) * d
			const nc = p.noise(x * 0.03, y * 0.03) * 2
			const alp = p.random(160, 255)
			const col = paletteRgb(petalos, nc + ic + p.random(1) * p.random(1), 0.5)
			ctx.save()
			ctx.translate(x, y)
			ctx.rotate(p.random(p.TWO_PI))
			ctx.globalAlpha = alp / 255
			const sprite = tint(
				Math.trunc(p.random(4)) * 4 + Math.trunc(p.random(4)),
				q(col[0]),
				q(col[1]),
				q(col[2]),
			)
			ctx.drawImage(sprite, -s * 2, -s * 2, s * 4, s * 4)
			ctx.restore()
		}
	}

	p.draw = (): void => {
		if (cursor >= blooms.length) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		ctx.save()
		place()
		const start = performance.now()
		while (cursor < blooms.length && performance.now() - start < FRAME_BUDGET) {
			drawBloom(blooms[cursor])
			cursor++
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lilacs",
	})
}

new p5(sketch)
