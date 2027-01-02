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

// Moving version of bluevel: the same two translucent velvet ribbons. The fixed coordinates of
// the four noise series that place their edges travel along small circles, so both ribbons
// slowly flow and fold over themselves. At time 0 it is the still's picture; it loops.

// Points along the wide ribbon, then the narrow one
const WIDE = 2000
const NARROW = 20000
const COUNT = WIDE + NARROW
// Radius of the circles the noise coordinates follow, in noise units
const FLOW = 0.035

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

	// Colors of a ribbon of cc points from index first: both vertices of a point share its
	// color, at alpha 150
	const ribbonColors = (
		vertexColors: Float32Array,
		first: number,
		cc: number,
	): void => {
		const ic = p.random(colors.length)
		const dc = p.random(0.001)
		for (let i = 0; i < cc; i++) {
			const col = getColor(ic + dc * i)
			const r = p.red(col) / 255
			const g = p.green(col) / 255
			const b = p.blue(col) / 255
			const a = 150 / 255
			vertexColors.set([r, g, b, a, r, g, b, a], (first + i) * 8)
		}
	}

	const build = (): void => {
		p.noiseSeed(seed)
		p.randomSeed(seed)

		det = p.random(0.0006, 0.001) * 0.6
		const vertexColors = new Float32Array(COUNT * 2 * 4)
		ribbonColors(vertexColors, 0, WIDE)
		ribbonColors(vertexColors, WIDE, NARROW)
		if (!renderer)
			renderer = createStripRenderer(p.width, p.height, [WIDE, NARROW])
		renderer.setColors(vertexColors)
	}

	// Edges of a ribbon centered on the canvas whose noise coordinates are shifted by (s, c)
	const ribbon = (
		first: number,
		cc: number,
		size: number,
		s: number,
		c: number,
	): void => {
		const half = size * 0.5
		const cx = p.width * 0.5
		const cy = p.height * 0.5
		for (let i = 0; i < cc; i++) {
			const t = i * det
			const k = (first + i) * 4
			positions[k] = cx + simplexNoise(t, s, seed + c) * half
			positions[k + 1] = cy + simplexNoise(c, t, seed - s) * half
			positions[k + 2] = cx + simplexNoise(t, 100 - c, seed + s) * half
			positions[k + 3] = cy + simplexNoise(100 - s, t, seed - c) * half
		}
	}

	p.draw = (): void => {
		if (!renderer) return
		const phase = loopPhase(p)
		const s = FLOW * Math.sin(phase)
		const c = FLOW * (1 - Math.cos(phase))
		ribbon(0, WIDE, p.width * 3, s, c)
		ribbon(WIDE, NARROW, p.width, s, c)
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
		algorithmName: "bluevel_motion",
	})
}

new p5(sketch)
