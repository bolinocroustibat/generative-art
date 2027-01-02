import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	lineParams,
	morphLine,
	type Point,
	traceLine,
	walkLine,
} from "../../helpers/tesse.ts"

// Steps of the wavy line
const RES = 120
// How far the line morphs (at 4 s, twice this of the way to another line)
const MORPH = 0.3

// Moving version of tesse_3: the same rows of bands bounded by a wavy line, mirrored on
// alternate rows. The wavy line, shared by every band, morphs slowly towards two other walks of
// the same noise and back, so all the waves swell and shift together. At time 0 it is the
// still's picture; it loops.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let background = "#000"
	let sw = 1
	let sh = 1
	let ww = 1
	let hh = 1
	// The line as the still draws it, then the two lines it morphs towards
	let lines: Point[][] = []
	let fills: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// Stroke sizes are drawn for a 960 px canvas, scaled to the canvas
	const unit = (): number => p.min(p.width, p.height) / 960

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rcol()

		sw = p.floor(p.random(8, 20))
		ww = p.width / sw
		sh = p.floor(p.random(8, 20) * 2)
		hh = p.height / sh

		p.noiseDetail(2, 0.5)
		const opts = { detMax: 0.2, ampMin: 0.6, ampMul: 2.2 }
		const params = lineParams(p, opts)
		// A second line's random values, unused
		lineParams(p, opts)

		// Motion only: the lines it morphs towards, walked from shifted noise
		const shift = (): number => p.random(0.3, 0.6)
		lines = [
			walkLine(p, params, 0, 0, ww, 0, RES),
			walkLine(p, params, 0, 0, ww, 0, RES, shift(), 0),
			walkLine(p, params, 0, 0, ww, 0, RES, 0, shift()),
		]

		// Band colors, a palette entry each (the still's blend falls on whole entries)
		fills = []
		for (let j = -2; j < sh + 2; j++) {
			for (let i = -2; i < sw + 2; i++) {
				const v = Math.abs(Math.abs((i + j) % 4) + (j % 2))
				fills.push(colors[v % colors.length])
			}
		}
		ready = true
	}

	// The band of an odd row and of an even row, with their top-left corner at the origin
	const bands = (line: Point[]): Path2D[] => {
		const odd = new Path2D()
		traceLine(odd, 0, 0, ww, 0, line, false, false)
		traceLine(odd, ww, hh, 0, hh, line, true, false)
		odd.closePath()
		const even = new Path2D()
		traceLine(even, ww, 0, 0, 0, line, true, false)
		traceLine(even, 0, hh, ww, hh, line, false, false)
		even.closePath()
		return [odd, even]
	}

	p.draw = (): void => {
		if (!ready) return
		const [a, b, c] = lines
		const [odd, even] = bands(morphLine(a, b, c, loopPhase(p), MORPH))

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.strokeStyle = `rgba(0,0,0,${10 / 255})`
		ctx.lineWidth = unit()
		let k = 0
		for (let j = -2; j < sh + 2; j++) {
			const band = j % 2 >= 1 ? odd : even
			for (let i = -2; i < sw + 2; i++) {
				ctx.setTransform(1, 0, 0, 1, i * ww, j * hh)
				ctx.fillStyle = fills[k++]
				ctx.fill(band)
				ctx.stroke(band)
			}
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "tesse/tesse_3_motion",
	})
}

new p5(sketch)
