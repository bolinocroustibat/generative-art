import p5 from "p5"
import {
	createSpinMesh,
	createSpinRenderer,
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	type Rgba,
	type SpinMesh,
	type SpinRenderer,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of trastos: the same discs, each with a triangle fading out on one corner. Each
// disc sways back and forth about its center, at its own phase, so its triangle turns inside it.
// At time 0 it is the still's picture; it loops.

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960
// Sides of the polygon a disc is drawn as
const DETAIL = 48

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

	const rgba = (source: p5.Color, alpha?: number): Rgba => [
		p.red(source),
		p.green(source),
		p.blue(source),
		alpha ?? p.alpha(source),
	]

	// A disc as a fan of triangles from its point at angle 0
	const disc = (
		mesh: SpinMesh,
		x: number,
		y: number,
		s: number,
		c: Rgba,
	): void => {
		const r = Math.abs(s) / 2
		const x0 = x + r
		for (let i = 1; i < DETAIL - 1; i++) {
			const a1 = (p.TWO_PI * i) / DETAIL
			const a2 = (p.TWO_PI * (i + 1)) / DETAIL
			mesh.triangle(
				x0,
				y,
				c,
				x + Math.cos(a1) * r,
				y + Math.sin(a1) * r,
				c,
				x + Math.cos(a2) * r,
				y + Math.sin(a2) * r,
				c,
			)
		}
	}

	// The still's random calls, in the same order, stored as triangles in canvas pixels
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rgba(getRandomColor(p, colors))
		const k = p.max(p.width, p.height) / SPACE
		const ox = p.width / 2 - (SPACE / 2) * k
		const oy = p.height / 2 - (SPACE / 2) * k

		const mesh = createSpinMesh()
		const centers: [number, number][] = []
		const units: (() => void)[] = []
		for (let i = 0; i < 400; i++) {
			const xx = ox + p.random(SPACE) * k
			const yy = oy + p.random(SPACE) * k
			const ss =
				p.random(20, 900) *
				p.random(1) *
				p.random(1) *
				p.random(1) *
				p.random(1)
			const ring = rgba(getRandomColor(p, colors), 220)
			const da = p.TAU / 3
			const r = p.max(0, ss * 0.5 - 5) * k
			const des = p.random(p.TAU)
			const corners: Rgba[] = []
			let fill = rgba(getRandomColor(p, colors))
			for (let j = 0; j < 3; j++) {
				if (j === 2) fill = rgba(getRandomColor(p, colors), 0)
				corners.push(fill)
			}
			const dot = rgba(getRandomColor(p, colors))
			const tri = (j: number): [number, number] => [
				xx + Math.cos(des + da * j) * r,
				yy + Math.sin(des + da * j) * r,
			]
			centers.push([xx, yy])
			units.push(() => {
				disc(mesh, xx, yy, ss * k, ring)
				disc(mesh, xx, yy, (ss - 5) * k, ring)
				const [x1, y1] = tri(0)
				const [x2, y2] = tri(1)
				const [x3, y3] = tri(2)
				mesh.triangle(
					x1,
					y1,
					corners[0],
					x2,
					y2,
					corners[1],
					x3,
					y3,
					corners[2],
				)
				disc(mesh, xx, yy, ss * 0.05 * k, dot)
			})
		}

		// Motion only, after all of the still's random calls
		for (let i = 0; i < units.length; i++) {
			const dir = p.random(1) < 0.5 ? -1 : 1
			const swing = dir * p.random(0.3, 0.6)
			mesh.group(centers[i][0], centers[i][1], 0, swing, p.random(p.TWO_PI))
			units[i]()
		}
		if (!renderer) renderer = createSpinRenderer(p.width, p.height)
		renderer.upload(mesh)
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
		algorithmName: "trastos/trastos_motion",
	})
}

new p5(sketch)
