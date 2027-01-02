import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Square = { x: number; y: number; size: number; radius: number }

// Moving version of spiral_square: the same nested rounded squares. The turn added at each step
// swings slowly back and forth, so the stack twists and untwists around its drifting centres.
// At time 0 it is the still's picture; it loops.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let background = "#000"
	let rt = 0
	let twist = 0
	let squares: Square[] = []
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

	const rcol = (): p5.Color => {
		return p.color(colors[p.floor(p.random(colors.length))])
	}

	const getColor = (value: number): p5.Color => {
		const v = value % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}

	const css = (c: p5.Color): string =>
		`rgb(${p.red(c)},${p.green(c)},${p.blue(c)})`

	const build = (): void => {
		p.randomSeed(seed)
		// Drawn in a 960 x 960 space: the spiral starts from a square of the short side
		const unit = p.min(p.width, p.height) / 960
		const size = 960 * unit

		background = css(rcol())
		rcol()
		const cc = p.floor(960 * p.random(0.1, 1) * p.random(1) + 1)
		const ic = p.random(colors.length)
		const dc = p.random(colors.length * 2) * p.random(1) * p.random(1)
		rt = p.random(-0.02, 0.02)
		const ang = p.random(p.TWO_PI)
		const da = p.random(-0.1, 0.1)
		const dd = p.random(1) * unit
		let xx = p.width / 2
		let yy = p.height / 2
		squares = []
		fills = []
		for (let j = 0; j < cc; j++) {
			const ss = p.map(j, 0, cc, size, 0)
			const smo = p.map(j, 0, cc, 0, 0.5) * size
			fills.push(css(getColor(ic + dc * j)))
			squares.push({ x: xx, y: yy, size: ss, radius: Math.min(smo, ss / 2) })
			xx += p.cos(ang + da * j) * dd
			yy += p.sin(ang + da * j) * dd
		}

		// Motion only: the innermost square swings by up to this many radians
		twist = p.random(0.5, 1) * (p.random(1) < 0.5 ? -1 : 1)
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		// The twist grows to its full size at 4 s and comes back
		const swing = (1 - Math.cos(loopPhase(p))) / 2
		const step = rt + (swing * twist) / squares.length
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		for (let j = 0; j < squares.length; j++) {
			const { x, y, size, radius } = squares[j]
			const a = step * j
			const cos = Math.cos(a)
			const sin = Math.sin(a)
			ctx.setTransform(cos, sin, -sin, cos, x, y)
			ctx.fillStyle = fills[j]
			ctx.beginPath()
			ctx.roundRect(-size / 2, -size / 2, size, size, radius)
			ctx.fill()
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "spiral_square/spiral_square_motion",
	})
}

new p5(sketch)
