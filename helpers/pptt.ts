import type p5 from "p5"
import { paletteRgb, type Rgb, rgbaString } from "./rgbPalette"

// Wavy vertical color strips, drawn in a 960 x 960 space centered on the canvas

export type PpttOptions = {
	// Number of strips across the 960 space
	cc: number
	osc1: number
	osc2: number
	amp: number
	// Swirl strength around the center; 0 disables the swirl
	rot: number
	// Extra strips on each side and extra length above and below
	stripMargin: number
	lengthMargin: number
	// Palette position of strip i at height y (0-960)
	colorAt: (i: number, y: number) => number
	// True when the color changes along a strip
	colorAlongStrip: boolean
}

const SPACE = 960
const STEP = 0.5
const CHUNK = 4

const deform = (o: PpttOptions, x: number, y: number): [number, number] => {
	if (o.rot !== 0) {
		const c = SPACE * 0.5
		const maxDist = SPACE * 0.4
		const dist = Math.hypot(x - c, y - c)
		if (dist < maxDist) {
			const ang = Math.atan2(y - c, x - c)
			const v1 = dist / maxDist
			const v2 = 1 - v1
			const nx = c + Math.cos(ang + Math.PI * v2 * o.rot) * dist * v1 * v1
			const ny = c + Math.sin(ang - Math.PI * v2 * o.rot) * dist * v1 * v1
			x += (nx - x) * v2
			y += (ny - y) * v2
		}
	}
	const vx = (y / SPACE) * Math.PI * 2 * o.osc1
	const vy = (x / SPACE) * Math.PI * 2 * o.osc2
	return [x + Math.cos(vx) * o.amp, y + Math.sin(vy) * o.amp]
}

// Fills one piece of strip i between heights j0 and j1
const fillPiece = (
	ctx: CanvasRenderingContext2D,
	o: PpttOptions,
	ss: number,
	i: number,
	j0: number,
	j1: number,
): void => {
	ctx.beginPath()
	for (let j = j0; j <= j1 + 1e-6; j += STEP) {
		const [x, y] = deform(o, i * ss, j)
		if (j === j0) ctx.moveTo(x, y)
		else ctx.lineTo(x, y)
	}
	for (let j = j1; j >= j0 - 1e-6; j -= STEP) {
		const [x, y] = deform(o, (i + 1) * ss, j)
		ctx.lineTo(x, y)
	}
	ctx.closePath()
	ctx.fill()
	ctx.stroke()
}

// Starts a picture: clears the canvas and returns a function that draws the next
// strips for about budgetMs and returns true once every strip is drawn
export const startPptt = (
	p: p5,
	rgb: Rgb[],
	o: PpttOptions,
): ((budgetMs: number) => boolean) => {
	const ctx = p.drawingContext as CanvasRenderingContext2D
	const scale = Math.min(p.width, p.height) / SPACE
	const ss = SPACE / o.cc
	const density = p.pixelDensity()

	ctx.save()
	ctx.setTransform(1, 0, 0, 1, 0, 0)
	ctx.fillStyle = "#ffffff"
	ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
	ctx.restore()

	// The 960 space plus whatever a non-square canvas shows around it
	const extraX = (p.width / scale - SPACE) * 0.5
	const extraY = (p.height / scale - SPACE) * 0.5
	const iEnd = o.cc + o.stripMargin + Math.ceil(extraX / ss)
	const jStart = -o.lengthMargin - Math.ceil(extraY)
	const jEnd = SPACE + o.lengthMargin + Math.ceil(extraY)
	let i = -o.stripMargin - Math.ceil(extraX / ss)

	return (budgetMs: number): boolean => {
		const begin = performance.now()
		ctx.save()
		ctx.setTransform(
			density * scale,
			0,
			0,
			density * scale,
			density * (p.width - SPACE * scale) * 0.5,
			density * (p.height - SPACE * scale) * 0.5,
		)
		// A hairline of the fill color hides the seams between pieces
		ctx.lineWidth = 0.6
		ctx.lineJoin = "round"
		while (i <= iEnd && performance.now() - begin < budgetMs) {
			if (o.colorAlongStrip) {
				for (let j = jStart; j < jEnd; j += CHUNK) {
					const col = rgbaString(
						paletteRgb(rgb, o.colorAt(i, j + CHUNK / 2), 0.6),
					)
					ctx.fillStyle = col
					ctx.strokeStyle = col
					fillPiece(ctx, o, ss, i, j, Math.min(j + CHUNK, jEnd))
				}
			} else {
				const col = rgbaString(paletteRgb(rgb, o.colorAt(i, 0), 0.6))
				ctx.fillStyle = col
				ctx.strokeStyle = col
				fillPiece(ctx, o, ss, i, jStart, jEnd)
			}
			i++
		}
		ctx.restore()
		return i > iEnd
	}
}
