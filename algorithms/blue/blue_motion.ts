import p5 from "p5"
import {
	createStripRenderer,
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	type StripRenderer,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Moving version of blue: the same translucent ribbon. The fixed coordinates of the four noise
// series that place its edges travel along small circles, so the ribbon slowly snakes and folds
// over itself. At time 0 it is the still's picture; it loops.

// Points along the ribbon
const COUNT = 10000
// Radius of the circles the noise coordinates follow, in noise units
const FLOW = 0.06

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let det = 0
	let renderer: StripRenderer | null = null
	const positions = new Float32Array(COUNT * 2 * 2)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(99999))
		build()
	}

	const getColor = (v: number): p5.Color => {
		const value = Math.abs(v) % colors.length
		const c1 = p.color(colors[Math.trunc(value) % colors.length])
		const c2 = p.color(colors[Math.trunc(value + 1) % colors.length])
		return p.lerpColor(c1, c2, (value % 1) ** 0.9)
	}

	const build = (): void => {
		p.noiseSeed(seed)
		p.randomSeed(seed)

		det = p.random(0.001) * 4.1
		const ic = p.random(colors.length)
		const dc = p.random(0.01)

		// Both vertices of a point share its color, at alpha 120
		const vertexColors = new Float32Array(COUNT * 2 * 4)
		for (let i = 0; i < COUNT; i++) {
			const col = getColor(ic + dc * i)
			const r = p.red(col) / 255
			const g = p.green(col) / 255
			const b = p.blue(col) / 255
			vertexColors.set([r, g, b, 120 / 255, r, g, b, 120 / 255], i * 8)
		}
		if (!renderer) renderer = createStripRenderer(p.width, p.height, [COUNT])
		renderer.setColors(vertexColors)
	}

	p.draw = (): void => {
		if (!renderer) return
		const phase = loopPhase(p)
		const s = FLOW * Math.sin(phase)
		const c = FLOW * (1 - Math.cos(phase))
		const size = p.width
		for (let i = 0; i < COUNT; i++) {
			const t = i * det
			positions[i * 4] = (simplexNoise(t, s, seed + c) * 0.5 + 0.5) * size
			positions[i * 4 + 1] = (simplexNoise(c, t, seed - s) * 0.5 + 0.5) * size
			positions[i * 4 + 2] =
				(simplexNoise(t, 100 - c, seed + s) * 0.5 + 0.5) * size
			positions[i * 4 + 3] =
				(simplexNoise(100 - s, t, seed - c) * 0.5 + 0.5) * size
		}
		renderer.draw(positions)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(renderer.canvas, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(99999))
			build()
		},
		algorithmName: "blue_motion",
	})
}

new p5(sketch)
