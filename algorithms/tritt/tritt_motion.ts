import p5 from "p5"
import {
	addBandedTriangle,
	type BandedTriangle,
	bandedSpin,
} from "../../helpers/bandedTriangles.ts"
import {
	createSpinMesh,
	createSpinRenderer,
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	type Rgba,
	type SpinRenderer,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of tritt: the same thousand banded triangles wrapping around the edges, under
// the same grid of dots. Each triangle turns about its center: a small one a third of a turn per
// loop, a larger one swings back and forth at its own phase, less the larger it is. The dots stay.
// At time 0 it is the still's picture; it loops.

type Rgb = [number, number, number]

// Alpha of the shadow at a triangle's edge
const SHADOW = 30

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let renderer: SpinRenderer | null = null
	let background: Rgba = [0, 0, 0, 255]
	let dots: HTMLCanvasElement | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	// The still's random calls, in the same order; the triangles go to the spin mesh and the dots
	// to a canvas of their own
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const bg = rcol()
		background = [bg[0], bg[1], bg[2], 255]

		const tris: BandedTriangle[] = []
		for (let i = 0; i < 1000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const a = p.random(p.TAU)
			const s = p.width * p.random(0.6) * p.random(0.1, 1)
			// A call the picture does not use, kept for the same sequence
			p.random(0.7, 0.9)
			tris.push({ x, y, a, s, col: rcol() })
		}

		dots = document.createElement("canvas")
		dots.width = p.width
		dots.height = p.height
		const ctx = dots.getContext("2d")
		const cc = p.floor(p.random(3, 26))
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cc; i++) {
				const sss = p.max(1, p.floor(ss * 0.02))
				const [r1, g1, b1] = rcol()
				const [r2, g2, b2] = rcol()
				if (!ctx) continue
				ctx.fillStyle = `rgba(${r1},${g1},${b1},${40 / 255})`
				ctx.fillRect(i * ss - sss * 1.5, j * ss - sss * 1.5, sss * 3, sss * 3)
				ctx.fillStyle = `rgb(${r2},${g2},${b2})`
				ctx.fillRect(i * ss - sss * 0.5, j * ss - sss * 0.5, sss, sss)
			}
		}

		// Motion only, after all of the still's random calls
		const mesh = createSpinMesh()
		for (const t of tris) {
			const spin = bandedSpin(p.random.bind(p), t.s, p.width, p.height)
			addBandedTriangle(mesh, t, p.width, p.height, SHADOW, spin)
		}
		if (!renderer) renderer = createSpinRenderer(p.width, p.height)
		renderer.upload(mesh)
	}

	p.draw = (): void => {
		if (!renderer || !dots) return
		renderer.draw(loopPhase(p), background)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(renderer.canvas, 0, 0)
		ctx.drawImage(dots, 0, 0)
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "tritt_motion",
	})
}

new p5(sketch)
