import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Vec3 = [number, number, number]
type Mat3 = [Vec3, Vec3, Vec3]
// p5.Geometry keeps per-vertex fill colors in vertexColors, which its typings leave out
type ColoredGeometry = p5.Geometry & { vertexColors: number[] }

const hasVertexColors = (geometry: p5.Geometry): geometry is ColoredGeometry =>
	"vertexColors" in geometry && Array.isArray(geometry.vertexColors)

// Up to 360,000 boxes: they go into one model, with a shader that darkens a thin band
// along each face border in place of Processing's default black stroke
const VERTEX_SHADER = `#version 300 es
precision highp float;
in vec3 aPosition;
in vec2 aTexCoord;
in vec4 aVertexColor;
uniform mat4 uModelViewMatrix;
uniform mat4 uProjectionMatrix;
out vec2 vUv;
out vec4 vColor;
void main() {
	vUv = aTexCoord;
	vColor = aVertexColor;
	gl_Position = uProjectionMatrix * uModelViewMatrix * vec4(aPosition, 1.0);
}
`

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
in vec4 vColor;
uniform float uEdgeWidth;
out vec4 outColor;
void main() {
	vec2 border = min(vUv, 1.0 - vUv) / max(fwidth(vUv), vec2(1e-6));
	float dist = min(border.x, border.y);
	float edge = 1.0 - smoothstep(uEdgeWidth - 0.5, uEdgeWidth + 0.5, dist);
	outColor = vec4(vColor.rgb * (1.0 - edge), 1.0);
}
`

const multiply = (a: Mat3, b: Mat3): Mat3 => {
	const out: Mat3 = [
		[0, 0, 0],
		[0, 0, 0],
		[0, 0, 0],
	]
	for (let r = 0; r < 3; r++) {
		for (let c = 0; c < 3; c++) {
			out[r][c] = a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c]
		}
	}
	return out
}

const apply = (m: Mat3, v: Vec3): Vec3 => [
	m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
	m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
	m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
]

const rotX = (a: number): Mat3 => [
	[1, 0, 0],
	[0, Math.cos(a), -Math.sin(a)],
	[0, Math.sin(a), Math.cos(a)],
]
const rotY = (a: number): Mat3 => [
	[Math.cos(a), 0, Math.sin(a)],
	[0, 1, 0],
	[-Math.sin(a), 0, Math.cos(a)],
]
const rotZ = (a: number): Mat3 => [
	[Math.cos(a), -Math.sin(a), 0],
	[Math.sin(a), Math.cos(a), 0],
	[0, 0, 1],
]

// Corner signs of each face, in the original's vertex order, and its outward normal
const FACES: { corners: Vec3[]; normal: Vec3 }[] = [
	{
		corners: [
			[-1, -1, -1],
			[1, -1, -1],
			[1, 1, -1],
			[-1, 1, -1],
		],
		normal: [0, 0, -1],
	},
	{
		corners: [
			[-1, -1, 1],
			[1, -1, 1],
			[1, 1, 1],
			[-1, 1, 1],
		],
		normal: [0, 0, 1],
	},
	{
		corners: [
			[-1, -1, -1],
			[1, -1, -1],
			[1, -1, 1],
			[-1, -1, 1],
		],
		normal: [0, -1, 0],
	},
	{
		corners: [
			[-1, 1, -1],
			[1, 1, -1],
			[1, 1, 1],
			[-1, 1, 1],
		],
		normal: [0, 1, 0],
	},
	{
		corners: [
			[-1, -1, -1],
			[-1, 1, -1],
			[-1, 1, 1],
			[-1, -1, 1],
		],
		normal: [-1, 0, 0],
	},
	{
		corners: [
			[1, -1, -1],
			[1, 1, -1],
			[1, 1, 1],
			[1, -1, 1],
		],
		normal: [1, 0, 0],
	},
]

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Vec3[] = []
	let faceShader: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255]
		})
		faceShader = p.createShader(VERTEX_SHADER, FRAGMENT_SHADER)
		seed = p.floor(p.random(999999))
		generate()
	}

	// getColor(v): lerp between two neighbouring palette colors
	const getColor = (v: number): Vec3 => {
		const n = rgbColors.length
		const value = Math.abs(v) % n
		const c1 = rgbColors[Math.floor(value) % n]
		const c2 = rgbColors[Math.floor(value + 1) % n]
		const t = value % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		// The original was 960 x 960, without pixelDensity
		const unit = p.height / 960
		// The colors depend on frameCount, which is 0 at setup (one flat color) and grows
		// with each key press: the port uses the count of a key press after ten seconds
		const frames = p.frameCount + 600

		p.push()
		// Processing's default ortho(): the default camera, near and far at eyeZ / 10 and eyeZ * 10
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		const near = eyeZ / 10
		const far = eyeZ * 10
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		p.ortho(-p.width / 2, p.width / 2, -p.height / 2, p.height / 2, near, far)
		const depth = -1000 * unit
		p.translate(0, 0, depth)

		const m = multiply(
			multiply(multiply(rotY(p.HALF_PI), rotX(p.HALF_PI)), rotZ(p.PI * 0.25)),
			rotX(p.random(-2, 2)),
		)

		const cc = p.floor(p.random(5, 300))
		const ss = (p.width * 3) / cc
		const dd = ss * cc * 0.5
		const amp = p.random(0.38, 0.44)

		const half: Vec3 = [ss * 0.5, ss * 0.5, ss * amp * 0.5]
		const faces = FACES.map((face) => ({
			corners: face.corners.map((c) =>
				apply(m, [c[0] * half[0], c[1] * half[1], c[2] * half[2]]),
			),
			visible: apply(m, face.normal)[2] > 1e-6,
		}))
		const margin = ss
		const halfW = p.width / 2 + margin
		const halfH = p.height / 2 + margin

		const geometry = new p5.Geometry(1, 1)
		if (!hasVertexColors(geometry)) {
			p.pop()
			return
		}

		const faceColors: Vec3[] = []
		for (let j = 0; j < cc * 2; j++) {
			for (let i = 0; i < cc * 2; i++) {
				faceColors.length = 0
				for (let f = 0; f < 6; f++) {
					faceColors.push(getColor(p.random(0.1) * frames))
				}
				const center = apply(m, [ss * i - dd, ss * i - dd, j * ss * 0.5 - dd])
				// Boxes off screen or clipped by the near and far planes are skipped
				if (Math.abs(center[0]) > halfW || Math.abs(center[1]) > halfH) continue
				const distance = eyeZ - (center[2] + depth)
				if (distance < near - margin || distance > far + margin) continue

				for (let f = 0; f < 6; f++) {
					const face = faces[f]
					if (!face.visible) continue
					const col = faceColors[f]
					const start = geometry.vertices.length
					for (const corner of face.corners) {
						geometry.vertices.push(
							p.createVector(
								center[0] + corner[0],
								center[1] + corner[1],
								center[2] + corner[2],
							),
						)
						geometry.vertexColors.push(col[0], col[1], col[2], 1)
					}
					geometry.uvs.push(0, 0, 1, 0, 1, 1, 0, 1)
					geometry.faces.push([start, start + 1, start + 2])
					geometry.faces.push([start, start + 2, start + 3])
				}
			}
		}

		p.noStroke()
		p.shader(faceShader)
		faceShader.setUniform(
			"uEdgeWidth",
			p.max(0.5, unit * p.pixelDensity() * 0.5),
		)
		p.model(geometry)
		// The still is drawn once, so its GPU buffers can go
		p.freeGeometry(geometry)
		p.resetShader()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "piel",
	})
}

new p5(sketch)
