import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas, over several frames.
// A short noisy stroke starts from every other pixel; strokes are drawn as dashes,
// added light on light, through a displacement field.
const SPACE = 960
const FRAME_BUDGET = 40

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let rgb: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let job: Generator<void, void, void> | null = null
	let detDef = 0
	let detAmp = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		palette = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number, power: number): Rgb => {
		const v = Math.abs(value) % rgb.length
		const c1 = rgb[Math.floor(v) % rgb.length]
		const c2 = rgb[Math.floor(v + 1) % rgb.length]
		const t = (v % 1) ** power
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	// Pushes a point along a noise angle quantized to eighths of a turn
	const def = (x: number, y: number): [number, number] => {
		let ang = p.noise(x * detDef, y * detDef, seed) * 2
		const mod = ang % (1 / 8)
		const smt = p.constrain(mod * 8 * 4 - 2, 0, 1)
		ang = (ang - mod * smt) * p.TWO_PI
		const amp = (simplexNoise(x * detAmp, y * detAmp, seed) * 0.5 + 0.5) * 100
		return [x + Math.cos(ang) * amp, y + Math.sin(ang) * amp]
	}

	const generate = (): void => {
		job = build()
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (!job) return
		const start = performance.now()
		const k = p.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)
		ctx.globalCompositeOperation = "lighter"
		while (performance.now() - start < FRAME_BUDGET) {
			if (job.next().done) {
				job = null
				p.noLoop()
				ctx.canvas.dataset.done = "true"
				break
			}
		}
		ctx.globalCompositeOperation = "source-over"
		p.pop()
	}

	function* build(): Generator<void, void, void> {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// A few colors picked from the palette, repeats allowed
		rgb = Array.from(
			{ length: Math.floor(p.random(3, 6)) },
			() => palette[Math.floor(p.random(palette.length))],
		)
		detDef = p.random(0.0008, 0.001) * 0.6
		detAmp = p.random(0.0008, 0.001) * 0.6
		p.background(0)

		const detAng = p.random(0.001)
		const desAng = p.random(10000)
		p.random(0.001)
		const desAng2 = p.random(10000)
		const detCol = p.random(0.0004, 0.0006) * 0.4
		const desCol = p.random(10000)
		const detLar = p.random(0.001)
		const desLar = p.random(0.001)
		const radNoise = p.random(0.001)
		const detPwrCol = p.random(0.02)
		const bb = 30

		ctx.lineWidth = 2
		for (let j = bb; j < SPACE - bb; j += 2) {
			for (let i = bb; i < SPACE - bb; i += 2) {
				let x = i
				let y = j + Math.cos(x * 0.2)
				const nc =
					p.noise(desCol + x * detCol, desCol + y * detCol) * rgb.length
				const lar = p.noise(desLar + x * detLar, desLar + y + detLar) * 60
				let previous: [number, number] | null = null
				let previousColor = ""
				for (let k = 0; k < lar; k++) {
					let ang = simplexNoise(detAng + x * desAng, detAng + y * desAng)
					ang += p.noise(
						desAng2 + x + Math.cos(ang) * radNoise,
						desAng2 + y + radNoise,
					)
					const n2 = simplexNoise(nc * 0.2, k * 0.001)
					const pwrCol = p.lerp(
						p.noise(x * detPwrCol, y * detPwrCol) * 2,
						0.5,
						0.2,
					)
					const c = getColor(n2 * 30 + ang * 0.05, pwrCol)
					const alpha = (p.random(40, 50) * 0.4) / 255
					const q = def(x, y)
					// Vertices are joined in pairs
					if (previous) {
						ctx.strokeStyle = previousColor
						ctx.beginPath()
						ctx.moveTo(previous[0], previous[1])
						ctx.lineTo(q[0], q[1])
						ctx.stroke()
						previous = null
					} else {
						previous = q
						previousColor = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha})`
					}
					x += Math.cos(ang)
					y += Math.sin(ang)
				}
			}
			yield
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "duros",
	})
}

new p5(sketch)
