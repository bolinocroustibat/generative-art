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
const RES = 40
// How far the edge lines morph (at 4 s, twice this of the way to another line)
const MORPH = 0.25

// Moving version of tesse_4: the same slanted rows of tiles with wavy edges. The slant of the
// rows swings slowly, so the tiles lean back and forth, and the two edge lines shared by every
// tile morph towards two other walks of the same noise and back. At time 0 it is the still's
// picture; it loops.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let background = "#000"
	let sw = 1
	let sh = 1
	let ww = 1
	let hh = 1
	let offsetX = 0
	let offsetY = 0
	// Each edge line as the still draws it, then the two lines it morphs towards
	let lines1: Point[][] = []
	let lines2: Point[][] = []
	let swing = 0
	let swingPhase = 0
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

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rcol()

		sw = p.floor(p.random(6, 16))
		ww = p.width / sw
		sh = p.floor(p.random(6, 16) * 2)
		hh = p.height / sh

		offsetX = p.random(-ww)
		offsetY = p.random(-hh)

		p.noiseDetail(2, 0.5)
		const opts = { detMax: 0.1, ampMin: 0.8, ampMul: 2.6 }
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
			walkLine(p, params2, 0, 0, ww, 0, RES),
			walkLine(p, params2, 0, 0, ww, 0, RES, shift(), 0),
			walkLine(p, params2, 0, 0, ww, 0, RES, 0, shift()),
		]
		// Motion only: how far the slant swings, as a share of a tile's width, and its phase
		swing = p.random(0.12, 0.2) * (p.random() < 0.5 ? -1 : 1)
		swingPhase = p.random(p.TWO_PI)

		// Tile colors, a palette entry each (the still's blend falls on whole entries)
		fills = []
		for (let j = -2; j < sh + 2; j++) {
			for (let i = -2; i < sw + 2; i++) {
				const v = Math.abs(((i + j) % 4) + Math.trunc(j / 2))
				fills.push(colors[v % colors.length])
			}
		}
		ready = true
	}

	// Adds the line's points stretched between (x1, y1) and (x2, y2); inv mirrors it, rev walks it backwards
	const vline = (
		path: Path2D,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		line: Point[],
		inv: boolean,
		rev: boolean,
	): void => {
		const a = line[0]
		const b = line[line.length - 1]
		const mul = Math.hypot(x2 - x1, y2 - y1) / Math.hypot(b.x - a.x, b.y - a.y)
		const ang = Math.atan2(y2 - y1, x2 - x1)
		const cos = Math.cos(ang) * mul
		const sin = Math.sin(ang) * mul
		for (let i = 0; i < line.length; i++) {
			const q = line[rev ? line.length - 1 - i : i]
			const qy = inv ? -q.y : q.y
			path.lineTo(x1 + q.x * cos - qy * sin, y1 + q.x * sin + qy * cos)
		}
	}

	// The tile of an odd row and of an even row, with their top-left corner at the origin
	const tiles = (line1: Point[], line2: Point[], slant: number): Path2D[] => {
		let dx = slant
		const odd = new Path2D()
		vline(odd, 0, 0, dx, hh, line2, false, true)
		vline(odd, 0, 0, ww, 0, line1, false, false)
		vline(odd, ww, 0, ww + dx, hh, line2, false, false)
		vline(odd, ww + dx, hh, dx, hh, line1, true, false)
		odd.closePath()
		dx *= -1
		const even = new Path2D()
		vline(even, ww - dx, 0, -dx, 0, line1, true, false)
		vline(even, -dx, 0, 0, hh, line2, true, false)
		vline(even, 0, hh, ww, hh, line1, false, false)
		vline(even, ww - dx, 0, ww, hh, line2, true, true)
		even.closePath()
		return [odd, even]
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		const [a1, b1, c1] = lines1
		const [a2, b2, c2] = lines2
		const line1 = morphLine(a1, b1, c1, phase, MORPH)
		// The second line takes its targets the other way round, so the two do not bend in step
		const line2 = morphLine(a2, c2, b2, phase, MORPH)
		const slant =
			ww * (0.2 + (Math.sin(phase + swingPhase) - Math.sin(swingPhase)) * swing)
		const [odd, even] = tiles(line1, line2, slant)

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		let k = 0
		for (let j = -2; j < sh + 2; j++) {
			const tile = j % 2 >= 1 ? odd : even
			for (let i = -2; i < sw + 2; i++) {
				ctx.setTransform(1, 0, 0, 1, offsetX + i * ww, offsetY + j * hh)
				ctx.fillStyle = fills[k++]
				ctx.fill(tile)
			}
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "tesse/tesse_4_motion",
	})
}

new p5(sketch)
