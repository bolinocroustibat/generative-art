import p5 from "p5"
import {
	createSpinMesh,
	createSpinRenderer,
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	type Rgba,
	type SpinRenderer,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Moving version of datido: the same radial petals pushed through a noise field. The petals
// twist about the center and back: each turns by an angle that grows from one end of the fan to
// the other, with a little sway of its own, so neighbours slide over each other. At time 0 it is
// the still's picture; it loops.
// Drawn in a 960 x 960 space, scaled and centered on the canvas, seen through a perspective lens.

const sketch = (p: p5) => {
	let seed: number
	let colors: string[]
	let renderer: SpinRenderer | null = null
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	// The still's random calls, in the same order, stored as triangles in canvas pixels
	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const k = p.min(p.width, p.height) / 960
		// The default WEBGL camera: eye on the z axis, 800 pixels from the origin
		const eyeZ = 800
		const ox = p.width / 2
		const oy = p.height / 2
		const project = (q: [number, number, number]): [number, number] => {
			const f = eyeZ / (eyeZ - q[2] * k)
			return [ox + (q[0] - 480) * k * f, oy + (q[1] - 480) * k * f]
		}

		const rgb = colors.map((c) => {
			const col = p.color(c)
			return [p.red(col), p.green(col), p.blue(col)]
		})
		const cx = 480
		const cy = 480
		const res = 56
		const da = p.TWO_PI / res
		const s = 960 * 0.7
		const amp = 0.8
		const det = p.random(0.0008)
		const aa = p.random(380)

		// Each petal as a strip of points and corner colors
		const strips: { xy: number[]; cols: Rgba[] }[] = []
		for (let i = 0; i < res; i++) {
			const v2 = i / res
			const a1 = da * i
			const a2 = da * (i + amp)
			let pwr = p.floor(p.random(1, 10))
			if (p.random(1) < 0.5) pwr = 1 / pwr
			const xy: number[] = []
			const cols: Rgba[] = []
			for (let j = 0; j < 800; j++) {
				const v1 = j / 800
				const s1 = s * v1 ** pwr
				const dm = p.PI * v2
				const [r, g, b] = rgb[p.floor(p.random(rgb.length))]
				let p1 = def(
					cx + p.cos(a1 + dm) * s1,
					cy + p.sin(a1 + dm) * s1,
					0,
					det,
					aa,
				)
				let p2 = def(
					cx + p.cos(a2 + dm) * s1,
					cy + p.sin(a2 + dm) * s1,
					0,
					det,
					aa,
				)
				p1 = def(p1[0], p1[1], p1[2], det, aa)
				p2 = def(p2[0], p2[1], p2[2], det, aa)
				xy.push(...project(p1), ...project(p2))
				cols.push([r, g, b, 0], [r, g, b, 255])
			}
			strips.push({ xy, cols })
		}

		// Motion only, after all of the still's random calls: the twist grows across the fan
		const mesh = createSpinMesh()
		strips.forEach(({ xy, cols }, i) => {
			const twist = 0.11 * (2 * (i / res) - 1) + p.random(-0.03, 0.03)
			// swing · (sin(phase − π/2) + 1) = swing · (1 − cos(phase)): widest at half the loop
			mesh.group(ox, oy, 0, twist, -Math.PI / 2)
			for (let v = 0; v + 2 < cols.length; v++) {
				mesh.triangle(
					xy[v * 2],
					xy[v * 2 + 1],
					cols[v],
					xy[v * 2 + 2],
					xy[v * 2 + 3],
					cols[v + 1],
					xy[v * 2 + 4],
					xy[v * 2 + 5],
					cols[v + 2],
				)
			}
		})
		renderer ??= createSpinRenderer(p.width, p.height)
		renderer.upload(mesh)
		ready = true
	}

	// Displaces a point along noise-driven angles; y moves by the full amplitude.
	const def = (
		x: number,
		y: number,
		z: number,
		det: number,
		amp: number,
	): [number, number, number] => {
		const a1 =
			simplexNoise(x * det, y * det, z * det + seed * 0.02) * p.TWO_PI * 2
		const a2 =
			simplexNoise(x * det, y * det + seed * 0.02, z * det) * p.TWO_PI * 2
		const a = simplexNoise(z * det, y * det, x * det + seed * 0.02) * amp
		return [
			x + p.cos(a1) * p.cos(a2) * a,
			y + p.sin(a1) * p.cos(a2) * amp,
			z + p.sin(a2) * a,
		]
	}

	p.draw = (): void => {
		if (!ready || !renderer) return
		renderer.draw(loopPhase(p), [250, 250, 250, 255])
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.drawImage(renderer.canvas, 0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "datido_motion",
	})
}

new p5(sketch)
