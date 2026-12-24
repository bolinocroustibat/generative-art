import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { hexToRgb } from "../../helpers/pointBatch.ts"
import { paletteColor, SplatBuffer } from "../../helpers/sandsea.ts"

// Two million particles warped twice by a simplex field, each dropped as five faint points.
// Drawn in a 960 x 960 space scaled to the canvas, a slice of particles per frame.

const DENSITY = 2
const PER_FRAME = 50000

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let buffer: SplatBuffer
	let context: CanvasRenderingContext2D
	let scale = 1
	let spaceW = 960
	let spaceH = 960
	let total = 0
	let done = 0
	let rgb: [number, number, number][] = []
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(DENSITY)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const desform = (x: number, y: number): [number, number] => {
		const ang =
			simplexNoise(desAng + x * detAng, desAng + y * detAng) * p.TWO_PI * 2
		const des = simplexNoise(desDes + x * detDes, desDes + y * detDes) * 120
		return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		scale = p.min(p.width, p.height) / 960
		spaceW = p.width / scale
		spaceH = p.height / scale
		buffer = new SplatBuffer(p.width * DENSITY, p.height * DENSITY, 230)
		rgb = colors.map(hexToRgb)

		desAng = p.random(1000)
		detAng = p.random(0.007, 0.01) * p.random(0.4, 1)
		desDes = p.random(1000)
		detDes = p.random(0.006, 0.01) * 0.2

		total = Math.round((2000000 * spaceW * spaceH) / (960 * 960))
		done = 0
		context.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (!buffer) return
		const toDevice = scale * DENSITY
		const end = Math.min(total, done + PER_FRAME)
		for (; done < end; done++) {
			const add = p.random(1) < 0.01
			const xx = spaceW * p.random(-0.2, 1.2)
			const yy = spaceH * p.random(-0.2, 1.2)
			let col = paletteColor(0, rgb, 1.1)
			if (p.random(1) < 0.05) col = [255, 0, 0]
			if (p.random(1) < 0.05) col = [0, 0, 255]
			let pos = desform(xx, yy)
			pos = desform(pos[0], pos[1])
			for (let k = 0; k < 5; k++) {
				const alpha = (p.random(200, 240) * 0.7 * 0.1) / 255
				const px = pos[0] + p.random(-1, 1) * p.random(1)
				const py = pos[1] + p.random(-1, 1) * p.random(1)
				buffer.point(
					px * toDevice,
					py * toDevice,
					toDevice,
					col[0],
					col[1],
					col[2],
					alpha,
					add,
				)
			}
		}
		buffer.flush(context)
		if (done >= total) {
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "sandsea",
	})
}

new p5(sketch)
