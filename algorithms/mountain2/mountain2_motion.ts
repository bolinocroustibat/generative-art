import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Radius of the circle the noise travels in one loop
const DRIFT = 0.15

type Band = {
	det: number
	speed: number
	stroke: string
	weight: number
	fill: string
	lines: boolean
}

// Moving version of mountain2: the same 80 stacked bands ripple sideways. The noise that steers
// each band is sampled along a circle that starts at the still's sample, so at time 0 it is the
// still's picture; the ridges sway back and forth and the loop is seamless.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let background = ""
	let bands: Band[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rcol().toString()

		bands = []
		let det = p.random(0.01)
		for (let i = 0; i < 80; i++) {
			det *= p.random(0.99, 1.01)
			const speed = p.random(3, 5)
			const stroke = rcol().toString()
			const weight = p.random(0.5, 2)
			const fill = rcol().toString()
			const lines = p.random(1) >= 0.9
			bands.push({ det, speed, stroke, weight, fill, lines })
		}
	}

	p.draw = (): void => {
		if (bands.length === 0) return

		const loop = loopPhase(p)
		// Offsets along the circle: zero at time 0
		const along = Math.sin(loop) * DRIFT
		const across = (Math.cos(loop) - 1) * DRIFT

		// Drawn with a 960 px noise scale and step length
		const unit = p.min(p.width, p.height) / 960
		const cc = bands.length
		const ss = p.height / cc
		const steps = (p.width / unit) * 0.2

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.lineCap = "round"
		ctx.lineJoin = "miter"

		const field = (x: number, y: number, det: number): number =>
			p.noise((x / unit) * det + along, (y / unit) * det, across)

		// Canvas paths directly: about 24k vertices a frame are too many for p5's vertex()
		const xs: number[] = []
		const ys: number[] = []
		for (let i = 0; i < cc; i++) {
			const band = bands[i]
			let lx = 0
			let ly = (i + 0.5) * ss
			const vel = (0.5 + field(lx, ly, band.det) * 0.8) * band.speed * unit
			xs.length = 0
			ys.length = 0
			xs.push(0)
			ys.push(p.height)
			const last = Math.floor(steps)
			for (let j = 0; j <= last; j++) {
				const ang = Math.PI * 1.5 + field(lx, ly, band.det) * Math.PI
				// The last point of the walk is left out of the band
				if (j < last) {
					xs.push(lx)
					ys.push(Math.min(Math.max(ly, 0), p.height))
				}
				lx += Math.cos(ang) * vel
				ly += Math.sin(ang) * vel
			}
			xs.push(p.width)
			ys.push(p.height)

			ctx.strokeStyle = band.stroke
			ctx.lineWidth = band.weight * unit
			ctx.beginPath()
			if (band.lines) {
				// Separate segments, one per pair of points
				for (let k = 0; k + 1 < xs.length; k += 2) {
					ctx.moveTo(xs[k], ys[k])
					ctx.lineTo(xs[k + 1], ys[k + 1])
				}
				ctx.stroke()
			} else {
				ctx.moveTo(xs[0], ys[0])
				for (let k = 1; k < xs.length; k++) ctx.lineTo(xs[k], ys[k])
				ctx.fillStyle = band.fill
				ctx.fill()
				ctx.stroke()
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "mountain2/mountain2_motion",
	})
}

new p5(sketch)
