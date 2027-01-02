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
	walkLine,
} from "../../helpers/tesse.ts"

// Steps of each edge line
const RES = 80
// How far the edge lines morph (at 4 s, twice this of the way to another line)
const MORPH = 0.25

// Moving version of tesse_2: the same checkerboard of light and white tiles. The two wobbly
// edge lines shared by every tile morph slowly towards two other walks of the same noise and
// back, each on its own phase, so all the edges bend together and the tiles keep fitting. At
// time 0 it is the still's picture; it loops.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let background = "#000"
	let sw = 1
	let sh = 1
	let ww = 1
	let hh = 1
	// Each edge line as the still draws it, then the two lines it morphs towards
	let lines1: Point[][] = []
	let lines2: Point[][] = []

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
		sh = p.floor(p.random(8, 20))
		hh = p.height / sh

		p.random(1000)
		p.random(0.008)

		p.noiseDetail(2, 0.5)
		const opts = { detMax: 0.2, ampMin: 0.2, ampMul: 10.2 }
		const params1 = lineParams(p, opts)
		const params2 = lineParams(p, opts)

		// The lines as the still draws them, then, for the motion only, the lines they morph
		// towards, walked from shifted noise
		const shift = (): number => p.random(0.05, 0.2)
		lines1 = [
			walkLine(p, params1, 0, 0, ww, 0, RES),
			walkLine(p, params1, 0, 0, ww, 0, RES, shift(), 0),
			walkLine(p, params1, 0, 0, ww, 0, RES, 0, shift()),
		]
		lines2 = [
			walkLine(p, params2, 0, 0, 0, hh, RES),
			walkLine(p, params2, 0, 0, 0, hh, RES, shift(), 0),
			walkLine(p, params2, 0, 0, 0, hh, RES, 0, shift()),
		]
		ready = true
	}

	// Outline of the cell with its top-left corner at the origin
	const mosaic = (line1: Point[], line2: Point[]): Path2D => {
		const path = new Path2D()
		path.moveTo(line1[0].x, line1[0].y)
		for (const q of line1) path.lineTo(q.x, q.y)
		for (const q of line2) path.lineTo(q.x + ww, q.y)
		for (let i = line1.length - 1; i >= 0; i--)
			path.lineTo(line1[i].x, line1[i].y + hh)
		for (let i = line2.length - 1; i >= 0; i--)
			path.lineTo(line2[i].x, line2[i].y)
		return path
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		const [a1, b1, c1] = lines1
		const [a2, b2, c2] = lines2
		const line1 = morphLine(a1, b1, c1, phase, MORPH)
		// The second line takes its targets the other way round, so the two do not bend in step
		const line2 = morphLine(a2, c2, b2, phase, MORPH)
		const cell = mosaic(line1, line2)

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.strokeStyle = `rgba(0,0,0,${220 / 255})`
		ctx.lineWidth = unit()
		ctx.lineJoin = "miter"
		ctx.lineCap = "round"
		const light = "rgb(210,210,210)"
		const white = "rgb(255,255,255)"
		for (let j = -2; j < sh + 2; j++) {
			for (let i = -2; i < sw + 2; i++) {
				ctx.setTransform(1, 0, 0, 1, i * ww, j * hh)
				ctx.fillStyle = (i + 2 + (j + 2)) % 2 ? white : light
				ctx.fill(cell)
				ctx.stroke(cell)
			}
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "tesse/tesse_2_motion",
	})
}

new p5(sketch)
