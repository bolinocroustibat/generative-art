import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { type Point, paletteColor, wovenQuad } from "../../helpers/tesse.ts"

type Cell = {
	x: number
	y: number
	odd: boolean
	flip: number
	subW: number
	subH: number
	c1: number
	c2: number
}

// Moving version of tesse: the same woven mosaic of checkered parallelograms. The two skews
// that tilt the cells swing slowly back and forth, each on its own phase, so the zigzag
// undulates while the cells keep sharing their edges. At time 0 it is the still's picture; it loops.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let ww = 1
	let hh = 1
	let aw = 0
	let ah = 0
	let swingW = 0
	let swingH = 0
	let phaseW = 0
	let phaseH = 0
	let cells: Cell[] = []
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

	const getColor = (v: number): p5.Color => paletteColor(p, colors, v)

	// Stroke sizes are drawn for a 960 px canvas, scaled to the canvas
	const unit = (): number => p.min(p.width, p.height) / 960

	const css = (c: p5.Color): string =>
		`rgb(${p.red(c)},${p.green(c)},${p.blue(c)})`

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const sw = p.floor(p.random(4, 12))
		ww = p.width / sw
		const sh = p.floor(p.random(4, 12))
		hh = p.height / sh

		const s1 = p.floor(p.random(2, 10) * p.random(0.8, 1))
		const s2 = p.floor(p.random(2, 10) * p.random(0.8, 1))
		aw = p.random(0.2)
		ah = p.random(0.9)

		fills = []
		const index = new Map<string, number>()
		const colorIndex = (c: p5.Color): number => {
			const key = css(c)
			let i = index.get(key)
			if (i === undefined) {
				i = fills.length
				fills.push(key)
				index.set(key, i)
			}
			return i
		}

		cells = []
		for (let j = -3; j < sh + 2; j++) {
			for (let i = -3; i < sw + 2; i++) {
				const ind = Math.abs((i + j + Math.trunc(j / 2)) % 4)
				const dark = ((i + j) % 2) * 0.08
				const c1 = p.lerpColor(getColor(ind), p.color(0), dark)
				const c2 = p.lerpColor(getColor(ind + 2), p.color(0), dark)
				const odd = Math.abs(i) % 2 >= 1
				cells.push({
					x: i * ww,
					y: j * hh,
					odd,
					flip: Math.abs(j) % 2 >= 1 ? -1 : 1,
					subW: odd ? s1 : s2,
					subH: odd ? s2 : s1,
					c1: colorIndex(c1),
					c2: colorIndex(c2),
				})
			}
		}

		// Motion only: how far and on which phase each skew swings
		swingW = p.random(0.03, 0.07)
		swingH = p.random(0.06, 0.14)
		phaseW = p.random(p.TWO_PI)
		phaseH = p.random(p.TWO_PI)
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		const kw = aw + (Math.sin(phase + phaseW) - Math.sin(phaseW)) * swingW
		const kh = ah + (Math.sin(phase + phaseH) - Math.sin(phaseH)) * swingH
		const dx = ww * kw
		const dy = hh * kh

		const paths = fills.map(() => new Path2D())
		const lines = new Path2D()
		const rows: Point[] = []
		for (const cell of cells) {
			const [a, b, c, d] = wovenQuad(
				cell.x,
				cell.y,
				ww,
				hh,
				dx,
				dy,
				cell.odd,
				cell.flip,
			)
			const { subW, subH } = cell
			// Lattice points row by row: v1 runs from edge a-b to edge d-c
			rows.length = 0
			for (let j = 0; j <= subH; j++) {
				const v1 = j / subH
				const x1 = a.x + (b.x - a.x) * v1
				const y1 = a.y + (b.y - a.y) * v1
				const x2 = d.x + (c.x - d.x) * v1
				const y2 = d.y + (c.y - d.y) * v1
				for (let i = 0; i <= subW; i++) {
					const v2 = i / subW
					rows.push({ x: x1 + (x2 - x1) * v2, y: y1 + (y2 - y1) * v2 })
				}
				lines.moveTo(x1, y1)
				lines.lineTo(x2, y2)
			}
			for (let i = 0; i <= subW; i++) {
				const v2 = i / subW
				lines.moveTo(a.x + (d.x - a.x) * v2, a.y + (d.y - a.y) * v2)
				lines.lineTo(b.x + (c.x - b.x) * v2, b.y + (c.y - b.y) * v2)
			}
			const stride = subW + 1
			for (let j = 0; j < subH; j++) {
				for (let i = 0; i < subW; i++) {
					const path = paths[(i + j) % 2 === 0 ? cell.c1 : cell.c2]
					const q0 = rows[j * stride + i]
					const q1 = rows[j * stride + i + 1]
					const q2 = rows[(j + 1) * stride + i + 1]
					const q3 = rows[(j + 1) * stride + i]
					path.moveTo(q0.x, q0.y)
					path.lineTo(q1.x, q1.y)
					path.lineTo(q2.x, q2.y)
					path.lineTo(q3.x, q3.y)
					path.closePath()
				}
			}
		}

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "rgb(200,200,200)"
		ctx.fillRect(0, 0, p.width, p.height)
		for (let k = 0; k < fills.length; k++) {
			ctx.fillStyle = fills[k]
			ctx.fill(paths[k])
		}
		ctx.strokeStyle = "rgba(0,0,0,0.0784)"
		ctx.lineWidth = unit()
		ctx.stroke(lines)
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "tesse/tesse_motion",
	})
}

new p5(sketch)
