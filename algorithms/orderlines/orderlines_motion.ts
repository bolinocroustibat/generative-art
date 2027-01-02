import p5 from "p5"
import {
	createSpinMesh,
	createSpinRenderer,
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	loopPhase,
	type Rgba,
	type SpinMesh,
	type SpinRenderer,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Moving version of orderlines: the same fading bars. The offsets of the two simplex fields
// that warp the bars slide slowly around small circles, so the bars sway like waves.
// At time 0 it is the still's picture; it loops.

// Drawn in a 960 x 960 space, scaled to the canvas.
const SPACE = 960
const BACKGROUND: Rgba = [8, 50, 139, 255]
// Radii of the circles the angle and displacement fields slide around, in noise units
const ANGLE_RADIUS = 0.15
const DISPLACEMENT_RADIUS = 0.08
// Floats per vertex in a spin mesh
const STRIDE = 11

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let renderer: SpinRenderer | null = null
	let mesh: SpinMesh | null = null
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0
	// Unwarped points (x, y) in the 960 space, and the point each vertex sits on
	let points: number[] = []
	let vertexPoint: number[] = []
	let warped = new Float64Array(0)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		desAng = p.random(1000)
		detAng = p.random(0.0001, 0.0003) * 10
		desDes = p.random(1000)
		detDes = p.random(0.0001, 0.0003)

		const desCol = p.random(1000)
		const detCol = p.random(0.001)
		p.random(1000)
		p.random(0.001)

		const cw = p.floor(p.random(12, 20) * 1.2)
		const ch = p.floor(p.random(10, 20) * 1.2)
		const ww = SPACE / cw
		const hh = SPACE / ch
		const sub = 40
		const built = createSpinMesh()
		built.group(0, 0, 0, 0, 0)
		points = []
		vertexPoint = []
		const point = (x: number, y: number): number => {
			points.push(x, y)
			return points.length / 2 - 1
		}
		// Vertical bars fading out downward, one strip of points per bar.
		for (let j = p.floor(ch * 0.2); j < p.floor(ch * 1.2); j++) {
			for (let i = p.floor(cw * -0.2); i < p.floor(cw * 1.2); i++) {
				if (p.random(1) < 0.6) continue
				const dy = p.floor(p.random(3))
				const x1 = i * ww
				const x2 = (i + 1) * ww
				const base = getInterpolatedColor(
					p,
					colors,
					p.noise(desCol + i * ww * detCol, desCol + j * hh * detCol) *
						colors.length *
						3,
				)
				const red = p.red(base)
				const green = p.green(base)
				const blue = p.blue(base)
				const left: number[] = []
				const right: number[] = []
				for (let k = 0; k <= sub; k++) {
					const y = p.map(k, 0, sub, (j - dy) * hh, (j + 1) * hh)
					left.push(point(x1, y))
					right.push(point(x2, y))
				}
				for (let k = 0; k < sub; k++) {
					const c1: Rgba = [red, green, blue, p.map(k, 0, sub, 1, 0) ** 2 * 255]
					const c2: Rgba = [
						red,
						green,
						blue,
						p.map(k + 1, 0, sub, 1, 0) ** 2 * 255,
					]
					const a = left[k]
					const b = right[k]
					const c = right[k + 1]
					const d = left[k + 1]
					built.triangle(0, 0, c1, 0, 0, c1, 0, 0, c2)
					built.triangle(0, 0, c1, 0, 0, c2, 0, 0, c2)
					vertexPoint.push(a, b, c, a, c, d)
				}
			}
		}
		mesh = built
		warped = new Float64Array(points.length)
		if (!renderer) renderer = createSpinRenderer(p.width, p.height)
	}

	p.draw = (): void => {
		if (!renderer || !mesh) return
		const phase = loopPhase(p)
		const ax = ANGLE_RADIUS * Math.sin(phase)
		const ay = ANGLE_RADIUS * (1 - Math.cos(phase))
		const dx = DISPLACEMENT_RADIUS * (1 - Math.cos(phase))
		const dy = -DISPLACEMENT_RADIUS * Math.sin(phase)
		const s = p.max(p.width, p.height) / SPACE

		for (let k = 0; k < points.length; k += 2) {
			const x = points[k]
			const y = points[k + 1]
			const ang = simplexNoise(
				desAng + x * detAng + ax,
				desAng + y * detAng + ay,
			)
			const des =
				simplexNoise(desDes + x * detDes + dx, desDes + y * detDes + dy) * 180
			warped[k] = (x + Math.cos(ang) * des) * s
			warped[k + 1] = (y + Math.sin(ang) * des) * s
		}
		const data = mesh.data
		for (let v = 0; v < vertexPoint.length; v++) {
			const k = vertexPoint[v] * 2
			data[v * STRIDE] = warped[k]
			data[v * STRIDE + 1] = warped[k + 1]
		}
		renderer.upload(mesh)
		renderer.draw(0, BACKGROUND)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(renderer.canvas, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "orderlines/orderlines_motion",
	})
}

new p5(sketch)
