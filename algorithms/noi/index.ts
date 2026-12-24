import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { type Rgb, toRgb } from "../../helpers/rgbPalette.ts"

// Drawn in a 960 x 960 space, rendered at twice that and scaled to cover the canvas
const SIZE = 960
const RES = 2
const BLOBS = 120
const ALPHA = 90 / 255
const BACKGROUND: Rgb = [0xc7, 0x01, 0xff]

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let buffer: HTMLCanvasElement
	let image: ImageData
	let blob = BLOBS
	// Separate generator for the jitter, so it does not disturb the seeded sequence
	let jitterState = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		rgb = toRgb(p, await getColorPalette())
		buffer = document.createElement("canvas")
		buffer.width = SIZE * RES
		buffer.height = SIZE * RES
		seed = p.floor(p.random(999999))
		generate()
	}

	const jitter = (): number => {
		jitterState = (jitterState * 1664525 + 1013904223) >>> 0
		return jitterState / 4294967296
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		jitterState = seed + 1
		image = new ImageData(SIZE * RES, SIZE * RES)
		const d = image.data
		for (let i = 0; i < d.length; i += 4) {
			d[i] = BACKGROUND[0]
			d[i + 1] = BACKGROUND[1]
			d[i + 2] = BACKGROUND[2]
			d[i + 3] = 255
		}
		blob = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Blends one dot of side RES over the buffer
	const dot = (x: number, y: number, c: Rgb): void => {
		const px = Math.round(x * RES)
		const py = Math.round(y * RES)
		const w = SIZE * RES
		const d = image.data
		for (let oy = 0; oy < RES; oy++) {
			const yy = py + oy
			if (yy < 0 || yy >= w) continue
			for (let ox = 0; ox < RES; ox++) {
				const xx = px + ox
				if (xx < 0 || xx >= w) continue
				const i = (yy * w + xx) * 4
				d[i] += (c[0] - d[i]) * ALPHA
				d[i + 1] += (c[1] - d[i + 1]) * ALPHA
				d[i + 2] += (c[2] - d[i + 2]) * ALPHA
			}
		}
	}

	// A ring of shaded grains: each grain is lit on one side and dark on the other
	const drawBlob = (): void => {
		const cx = SIZE * p.random(1)
		const cy = SIZE * p.random(1)
		const amp = p.random(0.15, 0.25)
		const shw = 0.8
		const col = rgb[p.floor(p.random(rgb.length))]
		const c: Rgb = [0, 0, 0]
		for (let i = 0; i < 8000; i++) {
			const ang = p.random(p.TWO_PI)
			const dis = SIZE * p.random(p.random(0.2, p.random(0.8, 1)), 1) * amp
			const bx = cx + Math.cos(ang) * dis
			const by = cy + Math.sin(ang) * dis
			for (let j = 0; j < 10; j++) {
				const a = jitter() * Math.PI * 2
				const dx = Math.cos(a)
				const dy = Math.sin(a)
				const dark = (dx * 0.5 + 0.5) * shw
				const light = (dy * 0.5 + 0.5) * shw
				for (let k = 0; k < 3; k++) {
					const v = col[k] * (1 - dark)
					c[k] = v + (255 - v) * light
				}
				dot(bx + dx, by + dy, c)
			}
		}
	}

	p.draw = (): void => {
		if (blob >= BLOBS) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (blob < BLOBS && performance.now() - start < 60) {
			drawBlob()
			blob++
		}
		buffer.getContext("2d")?.putImageData(image, 0, 0)
		const unit = Math.max(p.width, p.height) / SIZE
		ctx.save()
		ctx.translate((p.width - SIZE * unit) / 2, (p.height - SIZE * unit) / 2)
		ctx.scale(unit, unit)
		ctx.drawImage(buffer, 0, 0, SIZE, SIZE)
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "noi",
	})
}

new p5(sketch)
