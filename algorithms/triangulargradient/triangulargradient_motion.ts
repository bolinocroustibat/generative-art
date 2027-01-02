import p5 from "p5"
import {
	createSpinMesh,
	createSpinRenderer,
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	type Rgba,
	type SpinMesh,
	type SpinRenderer,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

// Moving version of triangulargradient: the same gradient rings on the circumcircles of a
// Delaunay triangulation. Each ring turns about its center at its own pace: some make one whole
// turn per loop, one way or the other, the others sway back and forth. At time 0 it is the
// still's picture; it loops.

type Point = { x: number; y: number }
type Triangle = [Point, Point, Point]

const circumcircle = (t: Triangle): { x: number; y: number; r2: number } => {
	const [a, b, c] = t
	const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y))
	const a2 = a.x * a.x + a.y * a.y
	const b2 = b.x * b.x + b.y * b.y
	const c2 = c.x * c.x + c.y * c.y
	const x = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d
	const y = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d
	return { x, y, r2: (a.x - x) ** 2 + (a.y - y) ** 2 }
}

// A ring: its center and radius, and the still's random values for it
type Ring = {
	x: number
	y: number
	r: number
	ang: number
	cs: number
	mr1: number
	mr2: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let renderer: SpinRenderer | null = null
	let background: Rgba = [0, 0, 0, 255]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const getColor = (value: number): Rgba => {
		const v = value % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		const c = p.lerpColor(c1, c2, v % 1)
		return [p.red(c), p.green(c), p.blue(c), p.alpha(c)]
	}

	// The still's random calls, in the same order, stored as rings
	const build = (): void => {
		p.randomSeed(seed)
		background = getColor(p.random(colors.length * 2))

		const points: Point[] = []
		const dd = -p.random(0.2, 0.4)
		const cc = 4 + p.floor(p.random(100) * p.random(1))
		for (let i = 0; i < cc; i++) {
			points.push({
				x: p.random(-p.width * dd, p.width * (1 + dd)),
				y: p.random(-p.height * dd, p.height * (1 + dd)),
			})
		}
		points.sort((a, b) => a.x - b.x)

		const rings: Ring[] = []
		for (const t of triangulatePoints(points)) {
			// Unused stroke pick, kept for the random sequence
			p.random(colors.length)
			const c = circumcircle(t)
			rings.push({
				x: c.x,
				y: c.y,
				r: Math.sqrt(c.r2),
				ang: p.random(p.TWO_PI),
				cs: p.floor(p.random(1, 4)),
				mr1: p.random(0.4) * p.random(1),
				mr2: p.random(0.4),
			})
		}

		// Motion only, after all of the still's random calls
		const mesh = createSpinMesh()
		for (const ring of rings) {
			const dir = p.random(1) < 0.5 ? -1 : 1
			if (p.random(1) < 0.5) mesh.group(ring.x, ring.y, dir, 0, 0)
			else
				mesh.group(
					ring.x,
					ring.y,
					0,
					dir * p.random(0.5, 1.2),
					p.random(p.TWO_PI),
				)
			addRing(mesh, ring)
		}
		if (!renderer) renderer = createSpinRenderer(p.width, p.height)
		renderer.upload(mesh)
	}

	// A ring whose width swells and shrinks once around, sweeping through the palette
	const addRing = (mesh: SpinMesh, ring: Ring): void => {
		const { x, y, r, ang, cs, mr1, mr2 } = ring
		const res = 180
		const da = p.TWO_PI / res
		for (let i = 0; i < res; i++) {
			const a1 = ang + i * da
			const a2 = ang + (i + 1) * da
			const r1 =
				p.map(p.cos(p.map(i, 0, res - 1, 0, p.TWO_PI)), -1, 1, mr1, mr2) * r
			const r2 =
				p.map(p.cos(p.map(i + 1, 0, res - 1, 0, p.TWO_PI)), -1, 1, mr1, mr2) * r
			const c1 = getColor(p.map(i, 0, res, 0, colors.length * cs))
			const c2 = getColor(p.map(i + 1, 0, res, 0, colors.length * cs))
			const ox1 = x + Math.cos(a1) * (r + r1)
			const oy1 = y + Math.sin(a1) * (r + r1)
			const ix1 = x + Math.cos(a1) * (r - r1)
			const iy1 = y + Math.sin(a1) * (r - r1)
			const ix2 = x + Math.cos(a2) * (r - r2)
			const iy2 = y + Math.sin(a2) * (r - r2)
			const ox2 = x + Math.cos(a2) * (r + r2)
			const oy2 = y + Math.sin(a2) * (r + r2)
			mesh.triangle(ox1, oy1, c1, ix1, iy1, c1, ix2, iy2, c2)
			mesh.triangle(ox1, oy1, c1, ix2, iy2, c2, ox2, oy2, c2)
		}
	}

	p.draw = (): void => {
		if (!renderer) return
		renderer.draw(loopPhase(p), background)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(renderer.canvas, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "triangulargradient/triangulargradient_motion",
	})
}

new p5(sketch)
