import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of linesordernoise: the same walks through a noise field, one per band. The
// field is sampled along a small circle in noise space, so the lines slowly ripple and drift.
// The bands, grid and frame never move and are drawn once to an offscreen canvas; each frame
// only walks and strokes the lines. At time 0 it is the still's picture; it loops.

// Radius of the circle the noise field follows, in noise units
const FLOW = 0.12
// Steps of each walk
const STEPS = 1100

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let background: HTMLCanvasElement | null = null
	let unit = 1
	let bb = 0
	let ss = 0
	let tw = 0
	// Noise detail of each band's walk
	let dets: number[] = []
	const xs = new Float64Array(STEPS)
	const ys = new Float64Array(STEPS)
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		p.background(getRandomColor(p, colors))

		// Drawn in a 960 x 960 space
		unit = p.min(p.width, p.height) / 960
		const cc = 60
		const cg = 5
		const gs = p.min(p.width, p.height) / (cc * cg)

		bb = 40 * unit
		tw = p.width - bb * 2
		const th = p.height - bb * 2
		ss = th / cc

		ctx.fillStyle = "rgba(0,0,0,0.47)"
		for (let j = 0; j < p.height; j += gs) {
			for (let i = 0; i < p.width; i += gs) {
				ctx.fillRect(i - unit * 0.5, j - unit * 0.5, unit, unit)
			}
		}

		p.strokeWeight(unit)
		p.stroke(0, 40)
		p.fill(255, 4)
		p.rect(bb - 2 * unit, bb - 2 * unit, tw + 4 * unit, th + 4 * unit)
		p.noFill()
		let det = p.random(0.01) / unit
		dets = []
		for (let i = 0; i < cc; i++) {
			p.stroke(0, 40)
			p.fill(255, p.random(8))
			p.rect(bb, bb + ss * i, tw, ss)
			p.line(bb, bb + (i + 0.5 - 2) * ss, p.width - bb, bb + (i + 0.5) * ss)
			det *= p.random(0.99, 1.01)
			dets.push(det)
		}

		for (let i = 0; i < cc - 1; i++) {
			// Colors for unused ribbons, still drawn from the random stream
			p.random(colors.length)
			p.random(1)
			p.random(100)
			if (p.random(1) < 0.1) p.random(10)
		}

		// Everything drawn so far stays still
		if (!background) background = document.createElement("canvas")
		background.width = ctx.canvas.width
		background.height = ctx.canvas.height
		const bctx = background.getContext("2d") as CanvasRenderingContext2D
		bctx.drawImage(ctx.canvas, 0, 0)
		ready = true
	}

	p.draw = (): void => {
		if (!ready || !background) return
		const phase = loopPhase(p)
		const ox = FLOW * Math.sin(phase)
		const oz = FLOW * (1 - Math.cos(phase))

		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(background, 0, 0)

		ctx.lineWidth = unit
		ctx.strokeStyle = "rgba(0,0,0,0.706)"
		// The last band's walk is not drawn
		for (let i = 0; i < dets.length - 1; i++) {
			const det = dets[i]
			const path = new Path2D()
			let lx = bb
			let ly = bb + (i + 0.5) * ss
			for (let iter = 0; iter < STEPS; iter++) {
				const ang =
					Math.PI * 1.5 + p.noise(lx * det + ox, ly * det, oz) * Math.PI
				lx += Math.cos(ang) * unit
				ly += Math.sin(ang) * unit
				xs[iter] = lx
				ys[iter] = ly
			}

			// Rotate and stretch the walk so it spans the band from end to end
			const fx = xs[0]
			const fy = ys[0]
			const dx0 = xs[STEPS - 1] - fx
			const dy0 = ys[STEPS - 1] - fy
			const dis = Math.hypot(dx0, dy0)
			const ang = Math.atan2(dy0, dx0)
			const k = tw / dis
			const cos = Math.cos(-ang) * k
			const sin = Math.sin(-ang) * k

			// Each group of 4 points is a closed outline
			for (let j = 0; j + 3 < STEPS; j += 4) {
				for (let q = 0; q < 4; q++) {
					const dx = xs[j + q] - fx
					const dy = ys[j + q] - fy
					const x = fx + dx * cos - dy * sin
					const y = fy + dx * sin + dy * cos
					if (q === 0) path.moveTo(x, y)
					else path.lineTo(x, y)
				}
				path.closePath()
			}
			// One stroke per walk, so crossing walks darken each other
			ctx.stroke(path)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "linesordernoise_motion",
	})
}

new p5(sketch)
