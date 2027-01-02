import p5 from "p5"
import {
	createSpinMesh,
	createSpinRenderer,
	getCanvasDimensions,
	loopPhase,
	type Rgba,
	type SpinMesh,
	type SpinRenderer,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of moscas: the same white starbursts of thin spikes on a near-black background.
// Each burst turns slowly about its center by a whole number of spikes per loop, one way or the
// other, so the fine spikes shimmer against each other where bursts overlap. The glows and
// center dots stay still. At time 0 it is the still's picture; it loops.

// Sides of the polygon a glow or dot is drawn as
const DETAIL = 48
const DENSITY = 2

const sketch = (p: p5) => {
	let seed: number
	let renderer: SpinRenderer | null = null

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		// Density 2 like the still: its spikes are finer than a pixel, and at density 1 they turn
		// grainy
		p.pixelDensity(DENSITY)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		build()
	}

	const disc = (
		mesh: SpinMesh,
		x: number,
		y: number,
		d: number,
		c: Rgba,
	): void => {
		const r = d / 2
		for (let i = 0; i < DETAIL; i++) {
			const a1 = (p.TWO_PI * i) / DETAIL
			const a2 = (p.TWO_PI * (i + 1)) / DETAIL
			mesh.triangle(
				x,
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

	// Ring of thin spikes fading from the inner radius to the tips
	const estrella = (
		mesh: SpinMesh,
		x: number,
		y: number,
		s1: number,
		s2: number,
		seg: number,
		c1: Rgba,
		c2: Rgba,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const da = p.TAU / seg
		for (let i = 0; i < seg; i++) {
			const a1 = da * i
			const a2 = da * (i + 0.5)
			mesh.triangle(
				x + Math.cos(a1) * r1,
				y + Math.sin(a1) * r1,
				c1,
				x + Math.cos(a2) * r2,
				y + Math.sin(a2) * r2,
				c2,
				x + Math.cos(a1 + da) * r1,
				y + Math.sin(a1 + da) * r1,
				c1,
			)
		}
	}

	// The still's random calls, in the same order, stored as triangles in device pixels
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const k = DENSITY
		const size = p.min(p.width, p.height)
		const c1: Rgba = [255, 255, 255, 255]
		const c2: Rgba = [255, 255, 255, 40]
		const glow: Rgba = [255, 255, 255, 20]
		const bursts: {
			xx: number
			yy: number
			s: number
			s1: number
			seg: number
		}[] = []
		for (let i = 0; i < 50; i++) {
			const xx = p.random(p.width) * k
			const yy = p.random(p.height) * k
			const s = size * p.random(0.5) * k
			const s1 = s * p.random(0.5, 0.8)
			// The star's angle, unused by the still
			p.random(p.TAU)
			const seg = p.floor(p.random(350, 540))
			bursts.push({ xx, yy, s, s1, seg })
		}

		// Motion only, after all of the still's random calls
		const mesh = createSpinMesh()
		for (const { xx, yy, s, s1, seg } of bursts) {
			mesh.group(xx, yy, 0, 0, 0)
			disc(mesh, xx, yy, s * 0.1, glow)
			const dir = p.random(1) < 0.5 ? -1 : 1
			const steps = p.floor(p.random(1, 4))
			mesh.group(xx, yy, (dir * steps) / seg, 0, 0)
			estrella(mesh, xx, yy, s1, s, seg, c1, c2)
			mesh.group(xx, yy, 0, 0, 0)
			disc(mesh, xx, yy, s * 0.02, c1)
		}
		if (!renderer) renderer = createSpinRenderer(p.width * k, p.height * k)
		renderer.upload(mesh)
	}

	p.draw = (): void => {
		if (!renderer) return
		renderer.draw(loopPhase(p), [10, 10, 10, 255])
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(renderer.canvas, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "moscas_motion",
	})
}

new p5(sketch)
