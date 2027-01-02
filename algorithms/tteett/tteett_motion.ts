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

// Moving version of tteett: the same giant banded triangle split into quarters, wrapping around
// the edges. Each triangle turns about its center: a small one a third of a turn per loop, a
// larger one swings back and forth at its own phase, less the larger it is. At time 0 it is the
// still's picture; it loops.

type Rgb = [number, number, number]

// Alpha of the shadow at a triangle's edge
const SHADOW = 20

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let renderer: SpinRenderer | null = null
	let background: Rgba = [0, 0, 0, 255]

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

	// The still's random calls, in the same order, stored as a spin mesh
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const bg = rcol()
		background = [bg[0], bg[1], bg[2], 255]

		const tris: BandedTriangle[] = []
		const size = p.max(p.width, p.height)
		tris.push(
			triangle(
				p.width * 0.5,
				p.height * 0.5,
				p.random(p.TAU),
				size * p.random(2.4, 3.8),
			),
		)

		// Splits the triangle at index i into four
		const sub = p.floor(p.random(80))
		for (let i = 0; i < sub; i++) {
			const t = tris[i]
			const d = t.s * 0.25
			tris.push(triangle(t.x, t.y, t.a + p.PI, t.s * 0.5))
			tris.push(
				triangle(t.x + p.cos(t.a) * d, t.y + p.sin(t.a) * d, t.a, t.s * 0.5),
			)
			tris.push(
				triangle(
					t.x + p.cos(t.a + p.TAU / 3) * d,
					t.y + p.sin(t.a + p.TAU / 3) * d,
					t.a,
					t.s * 0.5,
				),
			)
			tris.push(
				triangle(
					t.x + p.cos(t.a - p.TAU / 3) * d,
					t.y + p.sin(t.a - p.TAU / 3) * d,
					t.a,
					t.s * 0.5,
				),
			)
			tris.splice(tris.indexOf(t), 1)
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

	const triangle = (
		x: number,
		y: number,
		a: number,
		s: number,
	): BandedTriangle => {
		// A call the picture does not use, kept for the same sequence
		p.random(0.7, 0.9)
		return { x, y, a, s, col: rcol() }
	}

	p.draw = (): void => {
		if (!renderer) return
		renderer.draw(loopPhase(p), background)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(renderer.canvas, 0, 0)
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "tteett_motion",
	})
}

new p5(sketch)
