import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of cocirco: the same striped bands under the same dials. Both ends of every
// band slide back and forth along the big circle they start on, each at its own pace, so the
// bands sweep slowly across each other under the still dials. At time 0 it is the still's
// picture; it loops.

type Band = {
	a1: number
	a2: number
	r: number
	color: string
	stripeColor: string
	// The band and its stripes, with x from 0 to 1 along the band and y across it, in pixels
	body: Path2D
	stripes: Path2D
	// Motion: how far each end swings, in radians, and its phase
	amp1: number
	amp2: number
	phi1: number
	phi2: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let background = "#000"
	let bands: Band[] = []
	let dials: HTMLCanvasElement
	let fade: CanvasGradient
	let unitSquare: Path2D
	let cx = 0
	let cy = 0
	let dd = 0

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

	const rgba = (c: p5.Color, alpha: number): string =>
		`rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rgba(rcol(), 255)

		// Drawn at the height's scale: the lines cross the whole canvas
		const size = p.height
		cx = p.width * 0.5
		cy = p.height * 0.5
		dd = p.max(p.width, p.height) * 0.72
		bands = []
		for (let i = 0; i < 1000; i++) {
			const a1 = p.random(p.TWO_PI)
			const a2 = p.random(p.TWO_PI)
			const r1 = size * p.random(0.04) * p.random(1)
			const r2 = size * p.random(0.04) * p.random(1)
			const color = rgba(rcol(), 255)
			const body = new Path2D()
			body.moveTo(0, -r1)
			body.lineTo(0, r1)
			body.lineTo(1, r2)
			body.lineTo(1, -r2)
			body.closePath()

			const div = p.floor(p.random(32, 120))
			const stripeColor = rgba(rcol(), 255)
			const stripes = new Path2D()
			for (let j = 0; j < div; j++) {
				const m1 = j / div
				const m2 = (j + 0.5) / div
				const rr1 = p.lerp(r1, r2, m1)
				const rr2 = p.lerp(r1, r2, m2)
				stripes.moveTo(m1, -rr1)
				stripes.lineTo(m1, rr1)
				stripes.lineTo(m2, rr2)
				stripes.lineTo(m2, -rr2)
				stripes.closePath()
			}
			bands.push({
				a1,
				a2,
				r: p.max(r1, r2),
				color,
				stripeColor,
				body,
				stripes,
				amp1: 0,
				amp2: 0,
				phi1: 0,
				phi2: 0,
			})
		}

		dials = document.createElement("canvas")
		dials.width = p.width
		dials.height = p.height
		const dctx = dials.getContext("2d")
		if (dctx) paintDials(dctx, size)

		// Motion only, after all of the still's random calls
		for (const b of bands) {
			b.amp1 = p.random(0.02, 0.06)
			b.amp2 = p.random(0.02, 0.06)
			b.phi1 = p.random(p.TWO_PI)
			b.phi2 = p.random(p.TWO_PI)
		}

		const ctx = p.drawingContext as CanvasRenderingContext2D
		fade = ctx.createLinearGradient(0, 0, 0, 1)
		fade.addColorStop(0, `rgba(0, 0, 0, ${80 / 255})`)
		fade.addColorStop(1, "rgba(0, 0, 0, 0)")
		unitSquare = new Path2D()
		unitSquare.rect(0, 0, 1, 1)
		ready = true
	}

	// The dials, drawn once on a layer of their own: they lie over every band and do not move
	const paintDials = (ctx: CanvasRenderingContext2D, size: number): void => {
		const fill = (c: p5.Color): void => {
			ctx.fillStyle = rgba(c, 255)
		}
		const circle = (x: number, y: number, d: number, c: p5.Color): void => {
			fill(c)
			ctx.beginPath()
			ctx.arc(x, y, d * 0.5, 0, p.TAU)
			ctx.fill()
		}

		// Ring sector whose alpha goes from alpha1 at diameter s1 to alpha2 at diameter s2
		const arc2 = (
			x: number,
			y: number,
			s1: number,
			s2: number,
			a1: number,
			a2: number,
			col: p5.Color,
			alpha1: number,
			alpha2: number,
		): void => {
			const r1 = s1 * 0.5
			const r2 = s2 * 0.5
			if (r1 === r2) return
			const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
			gradient.addColorStop(0, rgba(col, alpha1))
			gradient.addColorStop(1, rgba(col, alpha2))
			ctx.fillStyle = gradient
			ctx.beginPath()
			ctx.arc(x, y, r2, a1, a2)
			if (r1 > 0) ctx.arc(x, y, r1, a2, a1, true)
			else if (a2 - a1 < p.TAU) ctx.lineTo(x, y)
			ctx.closePath()
			ctx.fill()
		}

		const black = p.color(0)
		for (let i = 0; i < 50; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = size * p.random(0.8) * p.random(1) * p.random(1)

			arc2(x, y, s, s * 1.4, 0, p.TAU, black, 60, 0)

			circle(x, y, s, rcol())

			arc2(x, y, 0, s, 0, p.TAU, rcol(), 0, 20)

			const div = p.floor(p.random(16, 69))
			const da = p.TWO_PI / div
			const amp = p.random(0.4, 0.6)
			const ang = p.random(p.TWO_PI)
			const c1 = rcol()
			const c2 = rcol()
			for (let j = 0; j < div; j++) {
				fill(c1)
				ctx.beginPath()
				ctx.moveTo(x, y)
				ctx.arc(x, y, s * 0.5, ang + da * j, ang + da * (j + amp))
				ctx.closePath()
				ctx.fill()
				arc2(x, y, 0, s, ang + da * j, ang + da * (j + amp), c2, 0, 20)
			}

			const ss = s * p.random(0.2)

			arc2(x, y, 0, ss * p.random(2, 3), 0, p.TAU, black, 20, 0)
			circle(x, y, ss, rcol())
		}
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		for (const b of bands) {
			const a1 = b.a1 + b.amp1 * (Math.sin(phase + b.phi1) - Math.sin(b.phi1))
			const a2 = b.a2 + b.amp2 * (Math.sin(phase + b.phi2) - Math.sin(b.phi2))
			const x1 = cx + Math.cos(a1) * dd
			const y1 = cy + Math.sin(a1) * dd
			const dx = cx + Math.cos(a2) * dd - x1
			const dy = cy + Math.sin(a2) * dd - y1
			const ang = Math.atan2(dy, dx) + Math.PI / 2
			const nx = Math.cos(ang)
			const ny = Math.sin(ang)
			const w = b.r * 2

			// The shadows on both sides, fading away from the band
			ctx.fillStyle = fade
			ctx.setTransform(dx, dy, -nx * w, -ny * w, x1, y1)
			ctx.fill(unitSquare)
			ctx.setTransform(dx, dy, nx * w, ny * w, x1, y1)
			ctx.fill(unitSquare)

			ctx.setTransform(dx, dy, nx, ny, x1, y1)
			ctx.fillStyle = b.color
			ctx.fill(b.body)
			ctx.fillStyle = b.stripeColor
			ctx.fill(b.stripes)
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(dials, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "cocirco/cocirco_motion",
	})
}

new p5(sketch)
