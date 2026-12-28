import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

// Sizes are set in an 800 x 800 space, scaled to fit the canvas
const BASE = 800
// How far each ring's diameter swings either way, as a share of the diameter
const BREATH = 0.08
// Scanlines that scroll past per loop
const SCANLINES_PER_LOOP = 6

type Ring = {
	size: number
	gray: number
	weight: number
	phase: number
	reach: number
}

// Moving version of gridscircles: the same grainy gradient, checkered tiles and mirror. The
// concentric rings breathe slowly, each widening and narrowing on its own rhythm, and the
// scanlines of the post pass roll gently down the screen. At time 0 it is the still's picture;
// it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let post: p5.Shader
	let ready = false
	let unit = 1
	let rings: Ring[] = []
	// The grainy gradient and the tiles, drawn once
	let gradient: HTMLCanvasElement | null = null
	let tiles: p5.Graphics | null = null

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		unit = p.min(p.width / BASE, p.height / BASE)
		const width = p.width / unit
		const height = p.height / unit

		// Vertical gradient with per-pixel grain
		const c1 = [p.random(256), p.random(256), p.random(256)]
		const c2 = [p.random(256), p.random(256), p.random(256)]
		const pw = p.width
		const ph = p.height
		if (!gradient) gradient = document.createElement("canvas")
		gradient.width = pw
		gradient.height = ph
		const gctx = gradient.getContext("2d") as CanvasRenderingContext2D
		const image = gctx.createImageData(pw, ph)
		const px = image.data
		for (let j = 0; j < ph; j++) {
			const t = j / ph
			const r = c1[0] + (c2[0] - c1[0]) * t
			const g = c1[1] + (c2[1] - c1[1]) * t
			const b = c1[2] + (c2[2] - c1[2]) * t
			for (let i = 0; i < pw; i++) {
				const n = Math.random() * 10 - 5
				const k = (j * pw + i) * 4
				px[k] = r + n
				px[k + 1] = g + n
				px[k + 2] = b + n
				px[k + 3] = 255
			}
		}
		gctx.putImageData(image, 0, 0)

		rings = []
		for (let i = 0; i < 10; i++) {
			const size = p.random(BASE * 0.8)
			const gray = 255 * p.floor(p.random(2))
			const weight = p.max(2, size * p.random(0.2) * p.random(1))
			rings.push({ size, gray, weight, phase: 0, reach: 0 })
		}

		if (!tiles) {
			tiles = p.createGraphics(p.width, p.height)
			tiles.pixelDensity(1)
		}
		tiles.clear()
		tiles.push()
		tiles.scale(unit)
		tiles.noStroke()
		for (let c = 0; c < 50; c++) {
			const t = p.floor(5 * p.pow(2, p.floor(p.random(1, 4))))
			let x = p.random(width)
			x -= x % t
			let y = p.random(height)
			y -= y % t
			tiles.fill(10, 240)
			tiles.rect(x, y, t, t)
			tiles.fill(250, 240)
			for (let j = 0; j < 8; j++) {
				for (let i = 0; i < 8; i++) {
					const tt = t / 10
					if ((i + j) % 2 === 0)
						tiles.rect(x + tt * (i + 1), y + tt * (j + 1), tt, tt)
				}
			}
		}
		tiles.pop()

		// Motion only, after every random call of the still
		for (const ring of rings) {
			ring.phase = p.random(p.TWO_PI)
			ring.reach = p.random(0.4, 1) * (p.random(1) < 0.5 ? -1 : 1)
		}
		ready = true
	}

	p.draw = (): void => {
		if (!ready || !gradient || !tiles) return
		const loop = loopPhase(p)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const width = p.width / unit
		const height = p.height / unit

		ctx.drawImage(gradient, 0, 0)
		p.push()
		p.scale(unit)
		p.noFill()
		for (const ring of rings) {
			const breath =
				(Math.sin(loop + ring.phase) - Math.sin(ring.phase)) *
				ring.reach *
				BREATH
			const size = ring.size * (1 + breath)
			p.stroke(ring.gray)
			p.strokeWeight(ring.weight * (1 + breath))
			p.ellipse(width / 2, height / 2, size, size)
		}
		p.pop()
		p.image(tiles, 0, 0)

		// Mirror the right half onto the left half
		const half = Math.floor(p.width / 2)
		ctx.save()
		ctx.setTransform(-1, 0, 0, 1, p.width, 0)
		ctx.drawImage(
			ctx.canvas,
			p.width - half,
			0,
			half,
			p.height,
			p.width - half,
			0,
			half,
			p.height,
		)
		ctx.restore()

		applyProcessingFilter(p, post, {
			iResolution: [p.width, p.height],
			iGlobalTime: (SCANLINES_PER_LOOP * loop) / (0.018 * p.height),
		})
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "gridscircles/gridscircles_motion",
	})
}

new p5(sketch)
