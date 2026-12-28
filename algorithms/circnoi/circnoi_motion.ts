import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type ColoredGeometry = p5.Geometry & { vertexColors: number[] }

type Blob = {
	x: number
	y: number
	rx: number
	ry: number
	rz: number
	geometry: ColoredGeometry | null
	rings: number
	// The largest turn of a ring, in radians, and the blob's own timing
	swing: number
	phase: number
}

const hasVertexColors = (geometry: p5.Geometry): geometry is ColoredGeometry =>
	"vertexColors" in geometry && Array.isArray(geometry.vertexColors)

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960
// The delay, in radians of the loop, from one ring to the next inside a blob
const RING_LAG = 0.35
// How far the innermost ring's center circles around the blob's, in units of the space
const CORE_DRIFT = 14

// Moving version of circnoi: the same stacks of noisy rings, each ring swinging gently around
// its blob's center a little after the one outside it, so a slow twist runs from the rim of each
// blob to its core and back, while the inner rings' centers circle slowly off the rim's, more
// toward the core, like a loose coil. Each blob has its own reach and timing. At time 0 it is the still's
// picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let rgb: number[][] = []
	let blobs: Blob[] = []
	let twist: p5.Shader | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		rgb = (await getColorPalette()).map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		// Ring j sits at z = (j + 1) * 0.1: it turns by its swing, delayed by j steps
		twist = p.baseColorShader().modify({
			uniforms: {
				"float loop": 0,
				"float swing": 0,
				"float phase": 0,
				"float lag": RING_LAG,
				"float rings": 1,
				"float drift": CORE_DRIFT,
			},
			"Vertex getObjectInputs": `(Vertex inputs) {
				float ring = floor(inputs.position.z * 10.0 + 0.5) - 1.0;
				float start = phase + ring * lag;
				float angle = (sin(loop + start) - sin(start)) * swing;
				float c = cos(angle);
				float s = sin(angle);
				vec2 shift = vec2(cos(loop + start) - cos(start), sin(loop + start) - sin(start));
				inputs.position.xy = vec2(
					c * inputs.position.x - s * inputs.position.y,
					s * inputs.position.x + c * inputs.position.y
				) + shift * drift * ring / rings;
				return inputs;
			}`,
		})
		seed = p.floor(p.random(999999))
		build()
	}

	// Smooth walk along the palette
	const getColor = (value: number): number[] => {
		const v = Math.abs(value) % rgb.length
		const c1 = rgb[Math.floor(v) % rgb.length]
		const c2 = rgb[Math.floor(v + 1) % rgb.length]
		const t = (v % 1) ** 0.8
		return [0, 1, 2].map((i) => (c1[i] + (c2[i] - c1[i]) * t) / 255)
	}

	const build = (): void => {
		for (const blob of blobs) {
			if (blob.geometry) p.freeGeometry(blob.geometry)
		}
		blobs = []
		p.randomSeed(seed)
		p.noiseSeed(seed)

		for (let k = 0; k < 80; k++) {
			let cx = SPACE * p.random(1)
			let cy = SPACE * p.random(1)
			cx -= cx % 40
			cy -= cy % 40

			const s = p.random(200, 500) * p.random(0.8, 1)
			const d1 = p.random(0.08) * p.random(1) * 5
			const d2 = p.random(0.08) * p.random(1) * 5
			const dd1 = p.random(1000)
			const dd2 = p.random(1000)
			const d = p.random(1000)
			const ampRad = p.random(1) * p.random(1) * p.random(1) * 2
			const ic = p.floor(p.random(rgb.length))
			const rot = p.random(p.TAU)
			const rings = p.floor(p.random(2, 40) * p.random(0.2, 1))

			const blob: Blob = {
				x: cx,
				y: cy,
				rx: p.random(p.PI) * p.random(-1, 1) * p.random(1) * 0.01,
				ry: p.random(p.PI) * p.random(-1, 1) * p.random(1) * 0.01,
				rz: p.random(p.PI) * p.random(-1, 1) * p.random(1) * 0.01,
				geometry: null,
				rings,
				swing: 0,
				phase: 0,
			}
			blobs.push(blob)

			// Every ring of the blob in one model: fans darker at the center
			const geometry = new p5.Geometry(1, 1)
			if (!hasVertexColors(geometry)) continue
			for (let j = 0; j < rings; j++) {
				const z = (j + 1) * 0.1
				const amp = p.map(j, 0, rings, 1, 0.1)
				const col = getColor(ic + j * 0.5)
				const col2 = col.map((c) => c * 0.8)
				const sub = Math.floor(Math.max(amp * s * p.PI * 0.3, 3))

				const xs: number[] = []
				const ys: number[] = []
				for (let i = 0; i < sub; i++) {
					const a = p.map(i, 0, sub, 0, p.TAU)
					const ang =
						simplexNoise(Math.cos(a) * d1 + d + dd1, Math.sin(a) * d1 + dd1) *
						ampRad
					const rad =
						(simplexNoise(
							Math.cos(ang) * d2 + dd2,
							Math.sin(a) * d2 + d + dd2,
						) *
							0.9 +
							0.1) **
							0.4 *
						s
					xs.push(Math.cos(a + rot) * rad * amp)
					ys.push(Math.sin(a + rot) * rad * amp)
				}

				// A NaN radius leaves a gap in the fan
				const center = geometry.vertices.length
				geometry.vertices.push(p.createVector(0, 0, z))
				geometry.vertexColors.push(col2[0], col2[1], col2[2], 1)
				for (let i = 0; i < sub; i++) {
					const ok = Number.isFinite(xs[i]) && Number.isFinite(ys[i])
					geometry.vertices.push(
						p.createVector(ok ? xs[i] : 0, ok ? ys[i] : 0, z),
					)
					geometry.vertexColors.push(col[0], col[1], col[2], 1)
				}
				for (let i = 0; i < sub; i++) {
					const n = (i + 1) % sub
					if (!Number.isFinite(xs[i] + xs[n] + ys[i] + ys[n])) continue
					geometry.faces.push([center, center + 1 + i, center + 1 + n])
				}
			}
			blob.geometry = geometry
		}

		// Motion only, after every draw of the still
		for (const blob of blobs) {
			blob.swing = p.random(0.12, 0.3) * (p.random(1) < 0.5 ? -1 : 1)
			blob.phase = p.random(p.TWO_PI)
		}
	}

	p.draw = (): void => {
		if (!twist || blobs.length === 0) return
		const loop = loopPhase(p)

		p.background(0)
		// Later blobs always cover earlier ones
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.push()
		p.scale(p.min(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		p.noStroke()
		p.shader(twist)
		twist.setUniform("loop", loop)
		for (const blob of blobs) {
			if (!blob.geometry) continue
			p.push()
			p.translate(blob.x, blob.y)
			p.rotateX(blob.rx)
			p.rotateY(blob.ry)
			p.rotateZ(blob.rz)
			twist.setUniform("swing", blob.swing)
			twist.setUniform("phase", blob.phase)
			twist.setUniform("rings", Math.max(blob.rings, 1))
			p.model(blob.geometry)
			p.pop()
		}
		p.resetShader()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "circnoi/circnoi_motion",
	})
}

new p5(sketch)
