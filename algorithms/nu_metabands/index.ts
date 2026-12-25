import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Metaballs cut into stacked paper layers. A field sums r² / d² over a handful of balls of
// varied size, on a gently wavy plane. The field is cut into height bands, each one a sheet
// of colored paper, and every sheet casts a soft shadow on the sheet below it. Marching
// squares then trace each cut as a thin dark contour line.

type Ball = { x: number; y: number; r2: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.height / 960
		const W = p.width
		const H = p.height

		// Colors: the darkest one inks the contours when the palette has enough colors, the
		// others are the sheets, light to dark and back again
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(b) - luminance(a),
		)
		const ink = sorted[sorted.length - 1]
		const sheets = sorted.length > 3 ? sorted.slice(0, -1) : sorted
		if (p.random(1) < 0.35) sheets.reverse()
		const cycle: Rgb[] = [...sheets]
		for (let i = sheets.length - 2; i > 0; i--) cycle.push(sheets[i])
		const bands = p.floor(p.random(7, 14))
		const offset = p.floor(p.random(cycle.length))
		const bandColor: Rgb[] = []
		for (let b = 0; b < bands; b++) {
			bandColor.push(cycle[(b + offset) % cycle.length])
		}

		// Balls: a few large, many small, spread over the canvas
		const balls: Ball[] = []
		const n = p.floor(p.random(8, 26))
		const scale = p.random(0.85, 1.3) * Math.sqrt(12 / n)
		for (let i = 0; i < n; i++) {
			const r =
				(p.random(1) < 0.25 ? p.random(55, 100) : p.random(15, 55)) *
				unit *
				scale
			balls.push({
				x: p.random(-0.05, 1.05) * W,
				y: p.random(-0.05, 1.05) * H,
				r2: r * r,
			})
		}
		// Level 1 - spread / sqrt(f): around a lone ball the cuts are evenly spaced in
		// distance, out to radius / spread
		const spread = p.random(0.28, 0.45)
		const toLevel = (f: number): number =>
			Math.max(0, 1 - spread / Math.sqrt(f + 1e-9))

		// Separable warp: x moves with y and y moves with x
		const warpA = p.random(1) < 0.7 ? p.random(10, 45) * unit : 0
		const fx1 = p.random(0.004, 0.012) / unit
		const fx2 = p.random(0.01, 0.025) / unit
		const ph = [p.random(6.28), p.random(6.28), p.random(6.28), p.random(6.28)]
		const shiftX = (y: number): number =>
			warpA * (Math.sin(y * fx1 + ph[0]) + 0.4 * Math.sin(y * fx2 + ph[1]))
		const shiftY = (x: number): number =>
			warpA * (Math.sin(x * fx1 + ph[2]) + 0.4 * Math.sin(x * fx2 + ph[3]))

		const level = (x: number, y: number): number => {
			const wx = x + shiftX(y)
			const wy = y + shiftY(x)
			let f = 0
			for (const b of balls) {
				const dx = wx - b.x
				const dy = wy - b.y
				f += b.r2 / (dx * dx + dy * dy + 1)
			}
			return toLevel(f)
		}

		// Band index per device pixel
		const cw = context.canvas.width
		const ch = context.canvas.height
		const density = cw / W
		const band = new Uint8Array(cw * ch)
		const frac = new Float32Array(cw * ch)
		const sx = new Float32Array(cw)
		const sy = new Float32Array(cw)
		for (let i = 0; i < cw; i++) {
			const x = (i + 0.5) / density
			sx[i] = x
			sy[i] = shiftY(x)
		}
		const bx = Float64Array.from(balls, (b) => b.x)
		const by = Float64Array.from(balls, (b) => b.y)
		const br = Float64Array.from(balls, (b) => b.r2)
		for (let j = 0; j < ch; j++) {
			const y = (j + 0.5) / density
			const shx = shiftX(y)
			for (let i = 0; i < cw; i++) {
				const wx = sx[i] + shx
				const wy = y + sy[i]
				let f = 0
				for (let k = 0; k < n; k++) {
					const dx = wx - bx[k]
					const dy = wy - by[k]
					f += br[k] / (dx * dx + dy * dy + 1)
				}
				const v = toLevel(f) * bands
				const b = Math.min(bands - 1, Math.floor(v))
				band[j * cw + i] = b
				frac[j * cw + i] = v - b
			}
		}

		// Fill with shadows: a pixel lies in the shadow of a higher sheet found up and to the
		// left of it, darker the closer that sheet is
		const image = context.createImageData(cw, ch)
		const data = image.data
		const reach = Math.max(2, Math.round(9 * unit * density))
		const steps = 6
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				const idx = j * cw + i
				const b = band[idx]
				let shade = 0
				for (let s = 1; s <= steps; s++) {
					const o = Math.round((reach * s) / steps)
					const ii = i - o
					const jj = j - Math.round(o * 1.3)
					if (ii < 0 || jj < 0) break
					if (band[jj * cw + ii] > b) {
						shade = 1 - (s - 1) / steps
						break
					}
				}
				// A faint lift towards the top of each sheet, and paper grain
				const lift = frac[idx] * 0.06
				const grain = (((i * 73856093) ^ (j * 19349663)) & 15) - 7.5
				const k = (1 - shade * 0.38) * (0.97 + lift)
				const c = bandColor[b]
				const o = idx * 4
				data[o] = c[0] * k + grain
				data[o + 1] = c[1] * k + grain
				data[o + 2] = c[2] * k + grain
				data[o + 3] = 255
			}
		}
		context.putImageData(image, 0, 0)

		// Contours: marching squares on a coarse grid, one path per level
		const step = 3 * unit
		const gw = Math.ceil(W / step) + 1
		const gh = Math.ceil(H / step) + 1
		const grid = new Float32Array(gw * gh)
		for (let j = 0; j < gh; j++) {
			for (let i = 0; i < gw; i++) {
				grid[j * gw + i] = level(i * step, j * step) * bands
			}
		}
		context.save()
		context.lineJoin = "round"
		context.lineCap = "round"
		context.strokeStyle = `rgba(${ink[0] | 0},${ink[1] | 0},${ink[2] | 0},0.85)`
		context.lineWidth = Math.max(0.6, 0.9 * unit)
		for (let t = 1; t < bands; t++) {
			context.beginPath()
			for (let j = 0; j < gh - 1; j++) {
				for (let i = 0; i < gw - 1; i++) {
					const a = grid[j * gw + i]
					const b = grid[j * gw + i + 1]
					const c = grid[(j + 1) * gw + i + 1]
					const d = grid[(j + 1) * gw + i]
					const code =
						(a >= t ? 8 : 0) |
						(b >= t ? 4 : 0) |
						(c >= t ? 2 : 0) |
						(d >= t ? 1 : 0)
					if (code === 0 || code === 15) continue
					const x = i * step
					const y = j * step
					// Edge crossings: top, right, bottom, left
					const top = (): [number, number] => [
						x + ((t - a) / (b - a)) * step,
						y,
					]
					const right = (): [number, number] => [
						x + step,
						y + ((t - b) / (c - b)) * step,
					]
					const bottom = (): [number, number] => [
						x + ((t - d) / (c - d)) * step,
						y + step,
					]
					const left = (): [number, number] => [
						x,
						y + ((t - a) / (d - a)) * step,
					]
					const line = (p1: [number, number], p2: [number, number]): void => {
						context.moveTo(p1[0], p1[1])
						context.lineTo(p2[0], p2[1])
					}
					const center = (a + b + c + d) / 4 >= t
					switch (code) {
						case 1:
						case 14:
							line(left(), bottom())
							break
						case 2:
						case 13:
							line(bottom(), right())
							break
						case 3:
						case 12:
							line(left(), right())
							break
						case 4:
						case 11:
							line(top(), right())
							break
						case 6:
						case 9:
							line(top(), bottom())
							break
						case 7:
						case 8:
							line(left(), top())
							break
						case 5:
							if (center) {
								line(left(), top())
								line(bottom(), right())
							} else {
								line(left(), bottom())
								line(top(), right())
							}
							break
						case 10:
							if (center) {
								line(left(), bottom())
								line(top(), right())
							} else {
								line(left(), top())
								line(bottom(), right())
							}
							break
					}
				}
			}
			context.stroke()
		}
		context.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_metabands",
	})
}

new p5(sketch)
