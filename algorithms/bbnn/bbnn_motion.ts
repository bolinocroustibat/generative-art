import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Box = { x: number; y: number; z: number; s: number }
// p5.Geometry keeps per-vertex fill colors in vertexColors, which its typings leave out
type ColoredGeometry = p5.Geometry & { vertexColors: number[] }

const hasVertexColors = (geometry: p5.Geometry): geometry is ColoredGeometry =>
	"vertexColors" in geometry && Array.isArray(geometry.vertexColors)

// Moving version of bbnn: the same subdivided box, built once into one model, tumbles slowly about
// its center: it swings sideways and tips back a little. At time 0 it is the still's picture; it
// loops.

// Swing about the vertical axis and tip about the horizontal one, in radians
const SWING = 0.22
const TIP = 0.14

// Each face has a dark border at alpha 40. Tens of thousands of boxes are too many for p5's
// stroke geometry, so all faces go into one model and a shader darkens a thin band along each
// face border instead, hidden by the depth test like strokes.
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

// Drawn for a 3250 px wide canvas with a 1 px edge
const BASE_WIDTH = 3250

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: [number, number, number][] = []
	let faceShader: p5.Shader
	let geometry: ColoredGeometry | undefined
	// The still's three random turns of the box
	let turns: [number, number, number] = [0, 0, 0]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		rgbColors = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255]
		})
		faceShader = p.createShader(VERTEX_SHADER, FRAGMENT_SHADER)
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		if (geometry) p.freeGeometry(geometry)
		geometry = undefined
		p.randomSeed(seed)
		p.noiseSeed(seed)
		turns = [p.random(p.TAU), p.random(p.TAU), p.random(p.TAU)]

		const boxes: Box[] = [newBox(0, 0, 0, p.width * p.random(1, 3))]
		const sub = p.floor(p.random(10000))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(boxes.length))
			// Boxes are subdivided in list order and a random one is removed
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

		const model = new p5.Geometry(1, 1)
		if (!hasVertexColors(model)) return
		for (const b of boxes) addFaces(model, b)
		geometry = model
	}

	p.draw = (): void => {
		if (!geometry) return
		const phase = loopPhase(p)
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

		// The ortho view stays centered on the default camera, so its origin is the top-left corner
		p.translate(-p.width / 2, -p.height / 2, -p.width * 3)
		p.rotateY(SWING * Math.sin(phase))
		p.rotateX((TIP * (1 - Math.cos(phase))) / 2)
		p.rotateX(turns[0])
		p.rotateY(turns[1])
		p.rotateZ(turns[2])

		p.shader(faceShader)
		faceShader.setUniform(
			"uEdgeWidth",
			p.max(0.75, (p.width / BASE_WIDTH) * p.pixelDensity()),
		)
		faceShader.setUniform("uEdgeAlpha", 40 / 255)
		p.model(geometry)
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
			build()
		},
		algorithmName: "bbnn_motion",
	})
}

new p5(sketch)
