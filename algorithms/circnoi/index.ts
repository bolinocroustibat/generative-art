import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type ColoredGeometry = p5.Geometry & { vertexColors: number[] }

const hasVertexColors = (geometry: p5.Geometry): geometry is ColoredGeometry =>
	"vertexColors" in geometry && Array.isArray(geometry.vertexColors)

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: p5.Color[] = []
	let rgb: number[][] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = (await getColorPalette()).map((hex) => p.color(hex))
		rgb = colors.map((c) => [p.red(c), p.green(c), p.blue(c)])
		seed = p.floor(p.random(999999))
		generate()
	}

	// Smooth walk along the palette
	const getColor = (value: number): number[] => {
		const v = Math.abs(value) % rgb.length
		const c1 = rgb[Math.floor(v) % rgb.length]
		const c2 = rgb[Math.floor(v + 1) % rgb.length]
		const t = (v % 1) ** 0.8
		return [0, 1, 2].map((i) => (c1[i] + (c2[i] - c1[i]) * t) / 255)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		// Later blobs always cover earlier ones
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.push()
		p.scale(p.min(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		p.noStroke()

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
			const ic = p.floor(p.random(colors.length))
			const rot = p.random(p.TAU)
			const rings = p.floor(p.random(2, 40) * p.random(0.2, 1))

			p.push()
			p.translate(cx, cy)
			p.rotateX(p.random(p.PI) * p.random(-1, 1) * p.random(1) * 0.01)
			p.rotateY(p.random(p.PI) * p.random(-1, 1) * p.random(1) * 0.01)
			p.rotateZ(p.random(p.PI) * p.random(-1, 1) * p.random(1) * 0.01)

			// Every ring of the blob in one model: fans darker at the center
			const geometry = new p5.Geometry(1, 1)
			if (!hasVertexColors(geometry)) {
				p.pop()
				continue
			}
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
			p.model(geometry)
			p.freeGeometry(geometry)
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circnoi",
	})
}

new p5(sketch)
