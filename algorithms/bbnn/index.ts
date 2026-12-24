import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Box = { x: number; y: number; z: number; s: number }
// p5.Geometry keeps per-vertex fill colors in vertexColors, which its typings leave out
type ColoredGeometry = p5.Geometry & { vertexColors: number[] }

const hasVertexColors = (geometry: p5.Geometry): geometry is ColoredGeometry =>
	"vertexColors" in geometry && Array.isArray(geometry.vertexColors)

// The original strokes every face with stroke(0, 40). Tens of thousands of boxes are too many
// for p5's stroke geometry, so all faces go into one model and a shader darkens a thin band
// along each face border instead, still hidden by the depth test like Processing's strokes.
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
uniform float uEdgeAlpha;
out vec4 outColor;
void main() {
	vec2 border = min(vUv, 1.0 - vUv) / max(fwidth(vUv), vec2(1e-6));
	float dist = min(border.x, border.y);
	float edge = 1.0 - smoothstep(uEdgeWidth - 0.5, uEdgeWidth + 0.5, dist);
	outColor = vec4(vColor.rgb * (1.0 - edge * uEdgeAlpha), 1.0);
}
`

// Processing sketch was 3250 px wide with the default 1 px stroke
const BASE_WIDTH = 3250

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: [number, number, number][] = []
	let faceShader: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		rgbColors = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255]
		})
		faceShader = p.createShader(VERTEX_SHADER, FRAGMENT_SHADER)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#00033D")

		p.push()
		p.camera(0, 0, 800, 0, 0, 0, 0, 1, 0)
		p.ortho(
			-p.width / 2,
			p.width / 2,
			-p.height / 2,
			p.height / 2,
			0.1,
			p.width * 40,
		)
		p.noStroke()

		// Processing's ortho stays centered on the default camera, so its origin is the top-left corner
		p.translate(-p.width / 2, -p.height / 2, -p.width * 3)
		p.rotateX(p.random(p.TAU))
		p.rotateY(p.random(p.TAU))
		p.rotateZ(p.random(p.TAU))

		const boxes: Box[] = [newBox(0, 0, 0, p.width * p.random(1, 3))]
		const sub = p.floor(p.random(10000))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(boxes.length))
			// The original subdivides boxes in list order and removes a random one
			const b = boxes[i]
			const ms = b.s * 0.5
			const o = ms * 0.5
			boxes.push(newBox(b.x - o, b.y - o, b.z - o, ms))
			boxes.push(newBox(b.x + o, b.y - o, b.z - o, ms))
			boxes.push(newBox(b.x - o, b.y + o, b.z - o, ms))
			boxes.push(newBox(b.x + o, b.y + o, b.z - o, ms))
			boxes.push(newBox(b.x - o, b.y - o, b.z + o, ms))
			boxes.push(newBox(b.x + o, b.y - o, b.z + o, ms))
			boxes.push(newBox(b.x - o, b.y + o, b.z + o, ms))
			boxes.push(newBox(b.x + o, b.y + o, b.z + o, ms))
			boxes.splice(ind, 1)
		}

		const geometry = new p5.Geometry(1, 1)
		if (!hasVertexColors(geometry)) {
			p.pop()
			return
		}
		for (const b of boxes) addFaces(geometry, b)

		p.shader(faceShader)
		faceShader.setUniform(
			"uEdgeWidth",
			p.max(0.75, (p.width / BASE_WIDTH) * p.pixelDensity()),
		)
		faceShader.setUniform("uEdgeAlpha", 40 / 255)
		p.model(geometry)
		// The still is drawn once, so its GPU buffers can go
		p.freeGeometry(geometry)
		p.resetShader()
		p.pop()
	}

	const newBox = (x: number, y: number, z: number, s: number): Box => {
		rcol() // each box picks a color it never uses
		return { x, y, z, s }
	}

	// Three faces of the box, one per axis, each on a random side, all in one random color
	const addFaces = (geometry: ColoredGeometry, b: Box): void => {
		const ms = b.s * 0.4999
		const v1 = p.random(1) < 0.5 ? -1 : 1
		const v2 = p.random(1) < 0.5 ? -1 : 1
		const v3 = p.random(1) < 0.5 ? -1 : 1
		const col = rcol()
		const quads: [number, number, number][][] = [
			[
				[-ms, -ms, ms * v1],
				[ms, -ms, ms * v1],
				[ms, ms, ms * v1],
				[-ms, ms, ms * v1],
			],
			[
				[-ms, ms * v2, -ms],
				[ms, ms * v2, -ms],
				[ms, ms * v2, ms],
				[-ms, ms * v2, ms],
			],
			[
				[ms * v3, -ms, -ms],
				[ms * v3, ms, -ms],
				[ms * v3, ms, ms],
				[ms * v3, -ms, ms],
			],
		]
		for (const quad of quads) {
			const start = geometry.vertices.length
			for (const [x, y, z] of quad) {
				geometry.vertices.push(p.createVector(b.x + x, b.y + y, b.z + z))
				geometry.vertexColors.push(col[0], col[1], col[2], 1)
			}
			geometry.uvs.push(0, 0, 1, 0, 1, 1, 0, 1)
			geometry.faces.push([start, start + 1, start + 2])
			geometry.faces.push([start, start + 2, start + 3])
		}
	}

	const rcol = (): [number, number, number] =>
		rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "bbnn",
	})
}

new p5(sketch)
