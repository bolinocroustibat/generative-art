import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import imageUrl from "./image.jpg?url"

// Processing sketch was 1600 x 1600
const BASE_SIZE = 1600
const COUNT = 10000
// Time spent drawing balls per frame, in milliseconds
const FRAME_BUDGET = 50
// Ball size the shadow sprite is drawn at
const SPRITE_TT = 160

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	// The palette is every distinct color of the source image, in pixel order
	let pallete: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let shadow: HTMLCanvasElement
	let cursor = COUNT
	let ready = false
	// Scale from sketch units to pixels, and the canvas size in sketch units
	let unit = 1
	let w = BASE_SIZE
	let h = BASE_SIZE

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// A CPU-backed context: many small paths raster faster in software
		const element = document.createElement("canvas")
		element.getContext("2d", { willReadFrequently: true })
		p.createCanvas(dimensions.width, dimensions.height, p.P2D, element)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const img = await p.loadImage(imageUrl)
		pallete = getPalleteImage(img)
		shadow = makeShadow()
		seed = p.floor(p.random(999999))
		generate()
		ready = true
	}

	const getPalleteImage = (img: p5.Image): Rgb[] => {
		img.loadPixels()
		const seen = new Set<number>()
		const aux: Rgb[] = []
		const px = img.pixels
		for (let i = 0; i < px.length; i += 4) {
			const key = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2]
			if (seen.has(key)) continue
			seen.add(key)
			aux.push([px[i], px[i + 1], px[i + 2]])
		}
		return aux
	}

	// Nine black rings at alpha 4, stroke widths 0.03 tt to 0.27 tt
	// (Java float steps 0.1 .. 0.9: the 1.0 step is lost to rounding)
	const makeShadow = (): HTMLCanvasElement => {
		const canvas = document.createElement("canvas")
		const side = Math.ceil(SPRITE_TT * 1.3) + 4
		canvas.width = side
		canvas.height = side
		const sctx = canvas.getContext("2d")
		if (!sctx) return canvas
		sctx.strokeStyle = "rgba(0, 0, 0, 0.0157)"
		for (let j = 1; j <= 9; j++) {
			sctx.lineWidth = SPRITE_TT * 0.3 * j * 0.1
			sctx.beginPath()
			sctx.arc(side / 2, side / 2, SPRITE_TT / 2, 0, Math.PI * 2)
			sctx.stroke()
		}
		return canvas
	}

	const circle = (x: number, y: number, d: number): void => {
		ctx.beginPath()
		ctx.arc(x * unit, y * unit, (d / 2) * unit, 0, Math.PI * 2)
		ctx.stroke()
	}

	// A ball: six offset copies, each a soft shadow ring and a colored outline
	const bola = (i: number): void => {
		const cx = w / 2
		const cy = h / 2
		const rad = (BASE_SIZE / 2) * 0.6
		const dis = p.random(rad)
		const ang = p.random(p.TWO_PI)
		const tt = p.random(1, 40) * p.map(dis, 0, rad, 1, 0.5)
		const x = cx + p.cos(ang) * dis
		const y = cy + p.sin(ang) * dis
		const [r, g, b] = pallete[i % pallete.length]
		// The shadow rings scale with tt, so one pre-composited sprite stands in for them
		const side = (shadow.width / SPRITE_TT) * tt * unit
		for (let k = 0; k < 6; k++) {
			ctx.drawImage(
				shadow,
				(x + k * 2) * unit - side / 2,
				(y + k * 2) * unit - side / 2,
				side,
				side,
			)
			ctx.lineWidth = 1.5 * unit
			ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(k * 50) / 255})`
			circle(x + k * 2, y + k * 2, tt)
		}
	}

	// Balls are drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (!ready) return
		if (cursor >= COUNT) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (cursor < COUNT && performance.now() - start < FRAME_BUDGET) {
			bola(cursor)
			cursor++
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / BASE_SIZE
		w = p.width / unit
		h = p.height / unit
		p.background(250)
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "bolapantone",
	})
}

new p5(sketch)
