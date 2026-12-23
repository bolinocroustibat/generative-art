import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Sector = { a1: number; a2: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	// The shadows go through a shader that scales their alpha by a per-pixel grain.
	// Here they are drawn on a scratch canvas, masked by a grain canvas, then copied.
	let scratch: HTMLCanvasElement
	let scratchCtx: CanvasRenderingContext2D
	let grain: HTMLCanvasElement
	// Processing keeps the last fill, including the transparent one the shadows leave behind
	let currentFill = "rgba(255, 255, 255, 1)"
	// The original draws its 20 flowers in one frame; the port draws one per frame
	let flower = 20

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		createGrain()
		seed = p.floor(p.random(999999))
		generate()
	}

	const createGrain = (): void => {
		const w = ctx.canvas.width
		const h = ctx.canvas.height
		grain = document.createElement("canvas")
		grain.width = w
		grain.height = h
		const grainCtx = grain.getContext("2d")
		scratch = document.createElement("canvas")
		scratch.width = w
		scratch.height = h
		const sc = scratch.getContext("2d")
		if (!grainCtx || !sc) return
		scratchCtx = sc
		const image = grainCtx.createImageData(w, h)
		const data = image.data
		for (let y = 0; y < h; y++) {
			// gl_FragCoord counts from the bottom, at pixel centers
			const fy = (h - y - 0.5) * 0.001
			for (let x = 0; x < w; x++) {
				const fx = (x + 0.5) * 0.001
				const v = Math.sin(fx * 12.9898 + fy * 78.233) * 43758.5453
				const r = v - Math.floor(v)
				const i = (y * w + x) * 4
				data[i + 3] = Math.round((0.001 + r ** 0.4) * 255)
			}
		}
		grainCtx.putImageData(image, 0, 0)
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const rgba = (c: p5.Color, alpha = 255): string =>
		`rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())
		currentFill = "rgba(255, 255, 255, 1)"

		flower = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (flower >= 20) return
		drawFlower()
		flower++
		if (flower >= 20) {
			p.noLoop()
			// Marks the canvas so captures can wait for the complete image
			ctx.canvas.dataset.done = "true"
		}
	}

	const drawFlower = (): void => {
		// The original was 960 x 960
		ctx.lineWidth = p.min(p.width, p.height) / 960
		{
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(0.5, 1.2) * p.random(0.2, 1)

			{
				const ccc = p.floor(p.random(2, p.random(2, 60)))
				const a1 = p.random(p.TWO_PI)
				const amp = p.random(p.TWO_PI)
				const da = amp / ccc
				ctx.strokeStyle = rgba(rcol())
				for (let k = 0; k < ccc; k++) {
					const ang = a1 + da * k
					const end = ang + da * p.random(1)
					// Processing's arc fills a pie with the current fill and strokes only the curve
					const r = s * 0.6
					ctx.fillStyle = currentFill
					ctx.beginPath()
					ctx.moveTo(x, y)
					ctx.arc(x, y, r, ang, end)
					ctx.closePath()
					ctx.fill()
					ctx.beginPath()
					ctx.arc(x, y, r, ang, end)
					ctx.stroke()
				}
			}

			const sub = p.floor(p.random(1, p.random(6, 24)))
			let as = s
			for (let i = 0; i < sub; i++) {
				const ns = as * p.random(p.random(0.3, 0.7), 0.8)

				{
					const col = rgba(rcol())
					const cc = p.floor(p.random(2, 20))
					const ia = p.random(p.TWO_PI)
					let ma = p.random(p.TWO_PI * 1.2)
					if (ma > p.TWO_PI) ma = p.TWO_PI
					const da = p.random(p.TWO_PI / cc) * p.random(0.5, 1)
					const amp = p.random(0.02, 0.98)
					const ms = p.random(ns, p.random(as, s))
					// The sectors do not overlap, so each fill and its shadow can be batched
					const sectors: Sector[] = []
					for (let j = 0; j < cc; j++) {
						const ang = ia + da * j
						sectors.push({ a1: ang, a2: ang + da * amp })
					}
					ctx.fillStyle = col
					for (const sector of sectors) {
						ring(ctx, x, y, ns * 0.5, ms * 0.5, sector.a1, sector.a2)
						ctx.fill()
					}
					shadow(x, y, ns * 0.5, ms * 0.5, sectors, 30)
				}

				shadow(x, y, ns * 0.5, as * 0.5, [{ a1: 0, a2: p.TWO_PI }], 10)
				currentFill = "rgba(0, 0, 0, 0)"
				if (p.random(1) < 0.7) currentFill = rgba(rcol())
				ctx.fillStyle = currentFill
				ctx.beginPath()
				ctx.arc(x, y, ns * 0.5, 0, p.TWO_PI)
				ctx.fill()

				as = ns
			}
		}
	}

	const ring = (
		target: CanvasRenderingContext2D,
		x: number,
		y: number,
		r1: number,
		r2: number,
		a1: number,
		a2: number,
	): void => {
		target.beginPath()
		target.arc(x, y, p.max(r1, r2), a1, a2)
		target.arc(x, y, p.min(r1, r2), a2, a1, true)
		target.closePath()
	}

	// Black ring sectors whose alpha fades from alpha at r1 to 0 at r2, grained
	const shadow = (
		x: number,
		y: number,
		r1: number,
		r2: number,
		sectors: Sector[],
		alpha: number,
	): void => {
		if (r1 === r2 || sectors.length === 0) return
		const density = p.pixelDensity()
		const reach = p.max(r1, r2) + 2
		const left = p.max(0, p.floor((x - reach) * density))
		const top = p.max(0, p.floor((y - reach) * density))
		const right = p.min(scratch.width, p.ceil((x + reach) * density))
		const bottom = p.min(scratch.height, p.ceil((y + reach) * density))
		const w = right - left
		const h = bottom - top
		if (w <= 0 || h <= 0) return

		scratchCtx.setTransform(1, 0, 0, 1, 0, 0)
		scratchCtx.globalCompositeOperation = "source-over"
		scratchCtx.clearRect(left, top, w, h)
		scratchCtx.setTransform(density, 0, 0, density, 0, 0)
		const gradient = scratchCtx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, `rgba(0, 0, 0, ${alpha / 255})`)
		gradient.addColorStop(1, "rgba(0, 0, 0, 0)")
		scratchCtx.fillStyle = gradient
		for (const sector of sectors) {
			ring(scratchCtx, x, y, r1, r2, sector.a1, sector.a2)
			scratchCtx.fill()
		}
		scratchCtx.setTransform(1, 0, 0, 1, 0, 0)
		scratchCtx.globalCompositeOperation = "destination-in"
		scratchCtx.drawImage(grain, left, top, w, h, left, top, w, h)
		scratchCtx.globalCompositeOperation = "source-over"

		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(scratch, left, top, w, h, left, top, w, h)
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "petalos",
	})
}

new p5(sketch)
