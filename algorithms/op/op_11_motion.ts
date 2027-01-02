import p5 from "p5"
import {
	getCanvasDimensions,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of op/op_11: the same black and white spiral of triangles. The whole spiral
// turns slowly one way, up to one of its arms' sectors (at most an eighth of a turn) halfway
// through the loop, then eases back. At time 0 it is the still's picture; it loops.

const sketch = (p: p5) => {
	let seed: number
	let ready = false
	// The spiral drawn once, larger than the canvas's diagonal so the corners stay covered
	let picture: HTMLCanvasElement
	let half = 0
	let swing = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		const diagonal = p.sqrt(p.width * p.width + p.height * p.height)
		const s = diagonal * 1.004
		half = Math.ceil(s / 2) + 2
		picture = document.createElement("canvas")
		picture.width = half * 2
		picture.height = half * 2
		const ctx = picture.getContext("2d")
		if (!ctx) return
		ctx.fillStyle = "#000"
		ctx.fillRect(0, 0, picture.width, picture.height)
		// The canvas center falls at (half + fraction) in the picture, so it lands on whole pixels
		const x = half + (p.width / 2 - Math.floor(p.width / 2))
		const y = half + (p.height / 2 - Math.floor(p.height / 2))
		const div = circle(ctx, x, y, s)
		// Motion only, after all of the still's random calls
		const dir = p.random(1) < 0.5 ? -1 : 1
		swing = Math.min(p.TWO_PI / div, p.QUARTER_PI) * dir
		ready = true
	}

	const circle = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		s: number,
	): number => {
		const scale = p.min(p.width, p.height) / 960
		const r = s * 0.5
		const da = p.random(p.TWO_PI) * p.random(1)
		const div = p.floor(p.random(2, 10))
		const cc = p.floor((s * p.PI) / div)
		for (let i = 0; i < cc; i++) {
			const dd = p.map(i, 0, cc, 0, r)
			const ss = ((160 * dd) / s) * scale
			for (let j = 0; j < div; j++) {
				ctx.fillStyle = (i + j) % 2 === 0 ? "#000" : "#fff"
				const a = da * i + (p.TWO_PI / div) * j
				tri(ctx, x + Math.cos(a) * dd, y + Math.sin(a) * dd, a, ss * 2)
			}
		}
		return div
	}

	const tri = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		a: number,
		ss: number,
	): void => {
		const spread = p.HALF_PI * 0.25
		ctx.beginPath()
		ctx.moveTo(x, y)
		ctx.lineTo(x + Math.cos(a - spread) * ss, y + Math.sin(a - spread) * ss)
		ctx.lineTo(x + Math.cos(a + spread) * ss, y + Math.sin(a + spread) * ss)
		ctx.closePath()
		ctx.fill()
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		// 0 at the start and the end of the loop, the whole swing halfway
		const angle = ((1 - Math.cos(loopPhase(p))) / 2) * swing
		const cx = p.width / 2
		const cy = p.height / 2
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "#000"
		ctx.fillRect(0, 0, p.width, p.height)
		const c = Math.cos(angle)
		const sn = Math.sin(angle)
		ctx.setTransform(c, sn, -sn, c, cx, cy)
		// The picture's spiral center sits at the canvas center, which the spiral turns around
		ctx.drawImage(
			picture,
			-half - (cx - Math.floor(cx)),
			-half - (cy - Math.floor(cy)),
		)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "op/op_11_motion",
	})
}

new p5(sketch)
