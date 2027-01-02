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
	mosaicPath,
	type Point,
	paletteColor,
	walkLine,
} from "../../helpers/tesse.ts"

// Steps of each edge line
const RES = 50
// How far the edge lines morph (at 4 s, twice this of the way to another line)
const MORPH = 0.25

// Moving version of tesse_1: the same grid of overlapping tiles with wobbly edges, colored by a
// noise field. The two edge lines shared by every tile morph slowly towards two other walks of
// the same noise and back, each on its own phase, so all the tiles bend together. At time 0 it
// is the still's picture; it loops.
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

	const css = (c: p5.Color): string =>
		`rgb(${p.red(c)},${p.green(c)},${p.blue(c)})`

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
		const a1 = walkLine(p, params1, 0, 0, ww, 0, RES)
		const params2 = lineParams(p, opts)
		const a2 = walkLine(p, params2, 0, 0, 0, hh, RES)

		const desCol = p.random(1000)
		const detCol = p.random(0.01)

		// Tile colors from the noise field, with the two random calls each tile spends
		fills = []
		for (let j = -1; j < sh + 1; j++) {
			for (let i = -1; i < sw + 1; i++) {
				const x = (i + 0.5) * ww
				const y = (j + 0.5) * hh
				const v = p.noise(desCol + x * detCol, desCol + y * detCol) * 8
				fills.push(css(paletteColor(p, colors, v)))
				p.random(0.14)
				p.random(colors.length)
			}
		}

		// Motion only: the lines they morph towards, walked from shifted noise
		const shift = (): number => p.random(0.05, 0.2)
		lines1 = [
			a1,
			walkLine(p, params1, 0, 0, ww, 0, RES, shift(), 0),
			walkLine(p, params1, 0, 0, ww, 0, RES, 0, shift()),
		]
		lines2 = [
			a2,
			walkLine(p, params2, 0, 0, 0, hh, RES, shift(), 0),
			walkLine(p, params2, 0, 0, 0, hh, RES, 0, shift()),
		]
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		const [a1, b1, c1] = lines1
		const [a2, b2, c2] = lines2
		const line1 = morphLine(a1, b1, c1, phase, MORPH)
		// The second line takes its targets the other way round, so the two do not bend in step
		const line2 = morphLine(a2, c2, b2, phase, MORPH)
		const cell = mosaicPath(line1, line2, ww, hh)

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		let k = 0
		for (let j = -1; j < sh + 1; j++) {
			for (let i = -1; i < sw + 1; i++) {
				ctx.setTransform(1, 0, 0, 1, i * ww, j * hh)
				ctx.fillStyle = fills[k++]
				ctx.fill(cell)
			}
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "tesse/tesse_1_motion",
	})
}

new p5(sketch)
