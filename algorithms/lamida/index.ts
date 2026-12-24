import p5 from "p5"
import {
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

// Drawn in a 960 x 960 space, scaled to the canvas
const SIZE = 960
// Distance from the eye to the picture plane (60 degree field of view)
const EYE = SIZE / 2 / Math.tan(Math.PI / 6)
const RINGS = 400

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgb: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let ring = RINGS

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgb = toRgb(p, colors)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		ring = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// One ring of radial strokes, added on top of the others, a few per frame
	const drawRing = (): void => {
		const f = EYE / (EYE - p.random(40))
		ctx.save()
		ctx.scale(f, f)
		let r1 = SIZE * p.random(0.01, 0.3)
		const r2 = SIZE * p.random(0.2, 0.8)
		r1 = p.lerp(r1, r2, p.random(p.random(0.8)))
		let res = Math.trunc(p.random(22, 93) * Math.trunc(p.random(100)))
		const da = (p.TWO_PI * p.random(1 * p.random(1))) / res
		res -= Math.trunc(res * p.random(p.random(0.2), 0.98))
		const desA = p.random(p.TWO_PI)
		let rot = Math.trunc(p.random(4) * p.random(1) * p.random(1))
		rot -= rot % 0.125
		const vc = p.random(0.2)
		const dc = p.random(colors.length)
		const alp = p.random(120, 240) * 0.22 * p.random(0.6, 1)
		const alpOsc = Math.trunc(p.random(10) * p.random(1))
		for (let i = 0; i < res; i++) {
			const v = i / res
			let a = da * i + Math.sin((i * p.TWO_PI * rot) / res) * 0.1
			ctx.strokeStyle = rgbaString(
				paletteRgb(rgb, a * a * vc + dc, 0.9),
				alp * (1 - Math.abs(Math.sin(v * Math.PI * alpOsc))),
			)
			ctx.lineWidth = p.random(1, p.random(1, 2))
			a += desA
			ctx.beginPath()
			ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1)
			ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2)
			ctx.stroke()
		}
		ctx.restore()
	}

	p.draw = (): void => {
		if (ring >= RINGS) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const unit = Math.min(p.width, p.height) / SIZE
		ctx.save()
		ctx.translate(p.width / 2, p.height / 2)
		ctx.scale(unit, unit)
		ctx.globalCompositeOperation = "lighter"
		const start = performance.now()
		while (ring < RINGS && performance.now() - start < 50) {
			drawRing()
			ring++
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lamida",
	})
}

new p5(sketch)
