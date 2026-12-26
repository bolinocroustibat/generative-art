import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// A stroked or filled polyline: its points as drawn in the still, and the undeformed points
// they come from, where the ripple is read
type Path = {
	style: string
	width: number
	fill: boolean
	base: Float32Array
	source: Float32Array
}

// Radius of the circle each noise field travels in one loop
const DRIFT = 0.12
// Spacing in pixels of the grid the ripple is computed on, then interpolated
const CELL = 12

// Moving version of toalla: the same warped grid of coloured threads and the same discs,
// rippling like cloth in the wind. The two noise fields that bend the grid travel along a
// circle, and every point moves by how much they changed since time 0, so at time 0 it is the
// still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0
	let amplitude = 30
	let paths: Path[] = []
	let cols = 0
	let rows = 0
	let dx = new Float32Array(0)
	let dy = new Float32Array(0)
	let restX = new Float32Array(0)
	let restY = new Float32Array(0)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		paths = []

		// Drawn in a 960 px space: pixel constants scale with the canvas
		const size = p.min(p.width, p.height)
		const sc = size / 960

		desAng = p.random(1000)
		detAng = (p.random(0.002, 0.01) * 0.05) / sc
		desDes = p.random(1000)
		detDes = (p.random(0.002, 0.01) * 0.2) / sc
		amplitude = 30 * sc

		const cc = p.floor(p.random(300, 360) * 0.3)
		const bb = 20 * sc
		const ssx = (p.width - bb * 2) / cc
		const ssy = (p.height - bb * 2) / cc

		const ic = p.random(1)
		const dc = p.random(0.05) * p.random(1)
		for (let j = 0; j <= cc; j++) {
			const style = rgba(getColor(ic + dc * j), 240)
			nline(style, 5 * sc, bb, bb + j * ssy, p.width - bb, bb + j * ssy)
		}
		for (let j = 0; j <= cc; j++) {
			const style = rgba(getColor(ic + dc * j), 240)
			nline(style, 2 * sc, bb + j * ssx, bb, bb + j * ssx, p.height - bb)
		}

		for (let i = 0; i < 10; i++) {
			const style = rgba(rcol(), 255)
			circle(
				style,
				p.width * p.random(0.25, 0.75),
				p.height * p.random(0.25, 0.75),
				size * p.random(0.05, 0.5),
			)
		}

		// The grid of the ripple, with the fields' rest state at time 0
		cols = Math.ceil(p.width / CELL) + 2
		rows = Math.ceil(p.height / CELL) + 2
		dx = new Float32Array(cols * rows)
		dy = new Float32Array(cols * rows)
		restX = new Float32Array(cols * rows)
		restY = new Float32Array(cols * rows)
		field(0, restX, restY)
	}

	const circle = (style: string, x: number, y: number, s: number): void => {
		const r = s * 0.5
		const cc = p.floor(Math.max(8, r * p.PI))
		const da = p.TAU / cc
		const source = new Float32Array((cc + 1) * 2)
		for (let i = 0; i <= cc; i++) {
			source[i * 2] = x + Math.cos(da * i) * r
			source[i * 2 + 1] = y + Math.sin(da * i) * r
		}
		addPath(style, 0, true, source)
	}

	const nline = (
		style: string,
		width: number,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
	): void => {
		const cc = p.floor(p.dist(x1, y1, x2, y2))
		const source = new Float32Array(Math.max(cc, 0) * 2)
		for (let i = 0; i < cc; i++) {
			const v = i / (cc - 1)
			source[i * 2] = p.lerp(x1, x2, v)
			source[i * 2 + 1] = p.lerp(y1, y2, v)
		}
		addPath(style, width, false, source)
	}

	const addPath = (
		style: string,
		width: number,
		fill: boolean,
		source: Float32Array,
	): void => {
		const base = new Float32Array(source.length)
		for (let i = 0; i < source.length; i += 2) {
			const [px, py] = desform(source[i], source[i + 1])
			base[i] = px
			base[i + 1] = py
		}
		paths.push({ style, width, fill, base, source })
	}

	const desform = (x: number, y: number): [number, number] => {
		const ang =
			simplexNoise(desAng + x * detAng, desAng + y * detAng) * p.TAU * 3
		const des =
			simplexNoise(desDes + x * detDes, desDes + y * detDes) * amplitude
		return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
	}

	// The displacement of the two fields on the ripple grid, with their samples moved along a
	// circle by the loop's phase
	const field = (
		loop: number,
		outX: Float32Array,
		outY: Float32Array,
	): void => {
		const along = Math.sin(loop) * DRIFT
		const across = (Math.cos(loop) - 1) * DRIFT
		for (let j = 0; j < rows; j++) {
			const y = (j - 1) * CELL
			for (let i = 0; i < cols; i++) {
				const x = (i - 1) * CELL
				const ang =
					simplexNoise(
						desAng + x * detAng + along,
						desAng + y * detAng,
						across,
					) *
					p.TAU *
					3
				const des =
					simplexNoise(
						desDes + x * detDes + along,
						desDes + y * detDes,
						across,
					) * amplitude
				outX[j * cols + i] = Math.cos(ang) * des
				outY[j * cols + i] = Math.sin(ang) * des
			}
		}
	}

	p.draw = (): void => {
		if (paths.length === 0) return
		const loop = loopPhase(p)
		field(loop, dx, dy)
		for (let k = 0; k < dx.length; k++) {
			dx[k] -= restX[k]
			dy[k] -= restY[k]
		}

		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.globalCompositeOperation = "source-over"
		ctx.fillStyle = "#010101"
		ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
		ctx.restore()

		ctx.save()
		ctx.globalCompositeOperation = "lighter"
		ctx.lineJoin = "round"
		const maxI = cols - 1.001
		const maxJ = rows - 1.001
		for (const path of paths) {
			const { base, source } = path
			if (base.length === 0) continue
			ctx.beginPath()
			for (let k = 0; k < base.length; k += 2) {
				// Bilinear interpolation of the ripple at the undeformed point
				const gx = Math.min(Math.max(source[k] / CELL + 1, 0), maxI)
				const gy = Math.min(Math.max(source[k + 1] / CELL + 1, 0), maxJ)
				const i0 = gx | 0
				const j0 = gy | 0
				const fx = gx - i0
				const fy = gy - j0
				const a = j0 * cols + i0
				const b = a + cols
				const ox =
					(dx[a] + (dx[a + 1] - dx[a]) * fx) * (1 - fy) +
					(dx[b] + (dx[b + 1] - dx[b]) * fx) * fy
				const oy =
					(dy[a] + (dy[a + 1] - dy[a]) * fx) * (1 - fy) +
					(dy[b] + (dy[b + 1] - dy[b]) * fx) * fy
				ctx.lineTo(base[k] + ox, base[k + 1] + oy)
			}
			if (path.fill) {
				ctx.closePath()
				ctx.fillStyle = path.style
				ctx.fill()
			} else {
				ctx.lineWidth = path.width
				ctx.strokeStyle = path.style
				ctx.stroke()
			}
		}
		ctx.restore()
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	// Palette position in [0, 1), wrapping around
	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % 1
		const ind1 = p.floor(v * n)
		const ind2 = (ind1 + 1) % n
		const c1 = rgbColors[ind1]
		const c2 = rgbColors[ind2]
		const t = (v * n) % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "toalla/toalla_motion",
	})
}

new p5(sketch)
