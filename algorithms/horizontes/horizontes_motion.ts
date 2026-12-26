import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a space 960 units across its shorter side
const DESIGN_SIZE = 960
// How far the ridge noise travels: the radius of its circle in noise space
const LOOP_RADIUS = 0.6

type Band = {
	y: number
	amp: number
	det: number
	des: number
	fill: string
	xs: Float32Array
	// The sideways shift and the ridge damping, which do not move: read once in build()
	dxs: Float32Array
	damps: Float32Array
}

// Moving version of horizontes: the same stacked bands, whose ridges rise and fall as their
// noise sample travels along a circle. At time 0 it is the still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let bands: Band[] = []
	let unit = 1
	let width = 0
	let height = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		bands = []

		unit = p.min(p.width, p.height) / DESIGN_SIZE
		width = p.width / unit
		height = p.height / unit

		const cc = p.floor(p.random(6, 40))
		const dc = p.random(600) * p.random(1)
		const ic = p.random(colors.length)
		for (let i = 0; i < cc; i++) {
			const col = p.map(i, 0, cc - 1, 0, 1) ** 0.7
			const hh = p.map(i, 0, cc - 1, 0, 1) ** 1.2

			const amp = p.random(1 / cc, 2 / cc)

			const det = p.random(0.001, 0.008)
			const des = p.random(10000)

			const det2 = p.random(0.0001, 0.001)
			const des2 = p.random(10000)

			const det3 = p.random(0.0001, 0.001)
			const des3 = p.random(10000)

			const fill = getColor(ic + col * colors.length * dc).toString()
			const ampw = p.random(100)
			const y = i + height * hh
			const count = Math.floor(width + 2 * ampw) + 1
			const xs = new Float32Array(count)
			const dxs = new Float32Array(count)
			const damps = new Float32Array(count)
			for (let k = 0; k < count; k++) {
				const x = -ampw + k
				xs[k] = x
				p.noiseDetail(2)
				dxs[k] = p.noise(des2 + x * det2, des2 + y * det2) * ampw - ampw * 0.5
				p.noiseDetail(1)
				damps[k] = p.noise(des3 + x * det3, des3 + y * det3) ** 0.2
			}
			bands.push({ y, amp, det, des, fill, xs, dxs, damps })
		}
	}

	p.draw = (): void => {
		if (bands.length === 0) return

		const loop = loopPhase(p)
		const sx = Math.sin(loop) * LOOP_RADIUS
		const sz = (Math.cos(loop) - 1) * LOOP_RADIUS

		p.background(0)
		p.push()
		p.scale(unit)
		p.noiseDetail(4)
		// Canvas paths directly: tens of thousands of vertices a frame are too many for vertex()
		const ctx = p.drawingContext as CanvasRenderingContext2D
		for (const band of bands) {
			const { y, amp, det, des, xs, dxs, damps } = band
			const ny = des + y * det
			const h = amp * height
			ctx.fillStyle = band.fill
			ctx.beginPath()
			for (let k = 0; k < xs.length; k++) {
				const x = xs[k]
				const dy = p.noise(des + x * det + sx, ny, sz) * h * damps[k]
				if (k === 0) ctx.moveTo(x + dxs[k], y + dy)
				else ctx.lineTo(x + dxs[k], y + dy)
			}
			ctx.lineTo(width, height)
			ctx.lineTo(0, height)
			ctx.closePath()
			ctx.fill()
		}
		p.pop()
	}

	const getColor = (v: number): p5.Color => {
		const value = Math.abs(v) % colors.length
		const c1 = p.color(colors[p.floor(value) % colors.length])
		const c2 = p.color(colors[p.floor(value + 1) % colors.length])
		return p.lerpColor(c1, c2, value % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "horizontes/horizontes_motion",
	})
}

new p5(sketch)
