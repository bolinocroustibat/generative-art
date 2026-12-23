import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Point = [number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	// Scratch canvas used to add up the three color layers of a gradient triangle
	let layer: HTMLCanvasElement
	let layerCtx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		layer = document.createElement("canvas")
		const context = layer.getContext("2d")
		if (!context) throw new Error("2D canvas context unavailable")
		layerCtx = context
		colors = await getColorPalette()
		palette = colors.map((hex): Rgb => {
			const color = p.color(hex)
			return [p.red(color), p.green(color), p.blue(color)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(30)

		const density = p.pixelDensity()
		layer.width = Math.ceil(p.width * density)
		layer.height = Math.ceil(p.height * density)

		// The original is a sub x sub grid on a 960 px square: cells keep their size on the short
		// side and the grid extends over the long side
		const span = p.min(p.width, p.height)
		const unit = span / 960

		p.noStroke()
		p.rectMode(p.CENTER)
		const sub = p.floor(p.random(3, p.random(5, 40)))
		const ss = span / sub
		const cols = p.ceil(p.width / ss - 1e-6)
		const rows = p.ceil(p.height / ss - 1e-6)

		const ver = p.random(0.8, 0.9)
		const man = ver - p.random(0.05, 0.1)

		const rnd = p.floor(p.random(5))
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const xx = i * ss
				const yy = j * ss
				if (rnd === 0) {
					fillRgb(rcol())
					diamond(xx, yy, ss * 0.5)
				}
				if (rnd === 1) {
					fillRgb(rcol())
					p.ellipse(xx, yy, ss, ss)
				}
				if (rnd === 2) {
					fillRgb(rcol())
					diamond(xx, yy, ss * 0.5)
					fillRgb(rcol())
					p.rect(xx, yy, ss * 0.5, ss * 0.5)
				}
				if (rnd === 3) {
					fillRgb(rcol())
					p.ellipse(xx, yy, ss, ss)
					fillRgb(rcol())
					p.ellipse(xx, yy, ss * 0.5, ss * 0.5)
				}
			}
		}

		// Dashed grid lines: 10 dashes per cell
		p.stroke(160)
		p.strokeWeight(unit)
		for (let j = 0; j <= rows; j++) {
			linee(0, j * ss, cols * ss, j * ss, cols * 10, 0.4)
		}
		for (let i = 0; i <= cols; i++) {
			linee(i * ss, 0, i * ss, rows * ss, rows * 10, 0.4)
		}

		p.noStroke()
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const xx = (i + 0.5) * ss
				const yy = (j + 0.5) * ss

				fillRgb(rcol())
				p.ellipse(xx - ss * 0.5, yy - ss * 0.5, ss * 0.07, ss * 0.07)
				p.fill(60)
				p.ellipse(xx - ss * 0.5, yy - ss * 0.5, ss * 0.06, ss * 0.06)

				p.fill(240)
				p.rect(xx, yy, ss * ver, ss * ver, 2 * unit)
				p.fill(250)
				p.beginShape()
				p.vertex(xx - ss * ver * 0.5, yy - ss * ver * 0.5)
				p.vertex(xx + ss * ver * 0.5, yy - ss * ver * 0.5)
				p.vertex(xx + ss * ver * 0.5, yy + ss * ver * 0.5)
				p.vertex(xx + ss * ver * 0.49, yy - ss * ver * 0.49)
				p.endShape(p.CLOSE)
				fillRgb(rcol())
				p.rect(xx, yy, ss * man, ss * man, 2 * unit)

				const halo = rcol()
				p.fill(halo[0], halo[1], halo[2], p.random(10))
				p.ellipse(xx, yy, ss * 2, ss * 2)

				for (let k = 0; k < 6; k++) {
					const shape = p.floor(p.random(5))
					if (shape === 0) {
						fillRgb(rcol())
						p.ellipse(xx, yy, ss * 0.5, ss * 0.5)
					}
					if (shape === 1) {
						fillRgb(rcol())
						diamond(xx, yy, ss * 0.5)
					}
					if (shape === 2) {
						fillRgb(rcol())
						diamond(xx, yy, ss * 0.5 * man)
					}
					if (shape === 3) {
						const ia = p.floor(p.random(4)) + 0.5
						const sca = processingRandom(2, p.floor(p.random(8)))
						const r = Math.SQRT2 * ss * 0.5 * sca
						const corners: Point[] = []
						const cornerColors: Rgb[] = []
						for (let l = 0; l < 3; l++) {
							cornerColors.push(rcol())
							corners.push([
								xx + Math.cos(p.HALF_PI * (l + ia)) * r,
								yy + Math.sin(p.HALF_PI * (l + ia)) * r,
							])
						}
						gradientTriangle(corners, cornerColors)
					}
				}
			}
		}

		p.fill(255, 16)
		for (let j = 0; j < rows * 2; j++) {
			for (let i = 0; i < cols * 2; i++) {
				p.ellipse(i * ss * 0.5, j * ss * 0.5, 2 * unit, 2 * unit)
			}
		}
	}

	// Processing's random(low, high) returns low without drawing when high <= low
	const processingRandom = (low: number, high: number): number =>
		high <= low ? low : p.random(low, high)

	const diamond = (x: number, y: number, r: number): void => {
		p.beginShape()
		p.vertex(x, y - r)
		p.vertex(x - r, y)
		p.vertex(x, y + r)
		p.vertex(x + r, y)
		p.endShape()
	}

	const linee = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		div: number,
		amp: number,
	): void => {
		for (let i = 0; i < div; i++) {
			const v1 = (i + amp) / div
			const v2 = (i + 1 - amp) / div
			p.line(
				p.lerp(x1, x2, v1),
				p.lerp(y1, y2, v1),
				p.lerp(x1, x2, v2),
				p.lerp(y1, y2, v2),
			)
		}
	}

	// Triangle with one color per corner, blended like OpenGL vertex colors: each corner's color
	// is weighted by a linear gradient (1 at the corner, 0 on the opposite side) and the three
	// layers are added up on a scratch canvas before being drawn
	const gradientTriangle = (corners: Point[], cornerColors: Rgb[]): void => {
		const density = p.pixelDensity()
		const xs = corners.map((corner) => corner[0])
		const ys = corners.map((corner) => corner[1])
		const left = Math.max(0, Math.floor(Math.min(...xs) * density) - 2)
		const top = Math.max(0, Math.floor(Math.min(...ys) * density) - 2)
		const right = Math.min(
			layer.width,
			Math.ceil(Math.max(...xs) * density) + 2,
		)
		const bottom = Math.min(
			layer.height,
			Math.ceil(Math.max(...ys) * density) + 2,
		)
		if (right <= left || bottom <= top) return

		layerCtx.setTransform(1, 0, 0, 1, 0, 0)
		layerCtx.clearRect(left, top, right - left, bottom - top)
		layerCtx.setTransform(density, 0, 0, density, 0, 0)
		layerCtx.globalCompositeOperation = "lighter"
		for (let k = 0; k < 3; k++) {
			const corner = corners[k]
			const a = corners[(k + 1) % 3]
			const b = corners[(k + 2) % 3]
			// Foot of the perpendicular from the corner to the opposite side
			const ex = b[0] - a[0]
			const ey = b[1] - a[1]
			const length = ex * ex + ey * ey
			const t =
				length > 0
					? ((corner[0] - a[0]) * ex + (corner[1] - a[1]) * ey) / length
					: 0
			const footX = a[0] + ex * t
			const footY = a[1] + ey * t
			const col = cornerColors[k]
			const gradient = layerCtx.createLinearGradient(
				footX,
				footY,
				corner[0],
				corner[1],
			)
			gradient.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},0)`)
			gradient.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},1)`)
			layerCtx.fillStyle = gradient
			layerCtx.beginPath()
			layerCtx.moveTo(corners[0][0], corners[0][1])
			layerCtx.lineTo(corners[1][0], corners[1][1])
			layerCtx.lineTo(corners[2][0], corners[2][1])
			layerCtx.closePath()
			layerCtx.fill()
		}
		layerCtx.globalCompositeOperation = "source-over"

		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(
			layer,
			left,
			top,
			right - left,
			bottom - top,
			left,
			top,
			right - left,
			bottom - top,
		)
		ctx.restore()
	}

	const fillRgb = (col: Rgb): void => {
		p.fill(col[0], col[1], col[2])
	}

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circity2",
	})
}

new p5(sketch)
