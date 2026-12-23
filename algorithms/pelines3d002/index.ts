import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number; z: number; col: p5.Color }

type Line = {
	x: number
	y: number
	z: number
	vel: number
	time: number
	timeLife: number
	detColor: number
	remove: boolean
	points: Point[]
}

// The sketch's data/fogLines.glsl, as a hook on p5's stroke shader:
// lines fade to black between fogNear and fogFar
const FOG = `(vec4 color, vec2 texCoord) {
	float depth = gl_FragCoord.z / gl_FragCoord.w;
	float fogFactor = smoothstep(fogNear, fogFar, depth);
	return mix(color, vec4(0.0, 0.0, 0.0, color.a), fogFactor);
}`

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let fogLines: p5.Shader | null = null
	let lines: Line[] = []
	const gridCount = 20
	const linesCount = 2000
	let gridSize = 0
	let det = 0
	let des1 = 0
	let des2 = 0
	let fov = p.PI / 2
	// The Processing sketch was 960 x 540: keep its vertical framing
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		fogLines = p.baseStrokeShader().modify({
			uniforms: { "float fogNear": 1000, "float fogFar": 3000 },
			"vec4 getFinalColor": FOG,
		})
		seed = p.floor(p.random(9999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.height / 540

		lines = []
		det = p.random(0.001) / unit
		des1 = p.random(10000)
		des2 = p.random(10000)
		fov = p.PI / p.random(2, p.random(2, 3))
	}

	p.draw = (): void => {
		if (!fogLines) return
		p.background(0)

		const cameraZ = p.height / 2 / p.tan(fov / 2)
		// PeasyCam looked at the origin from 400 pixels away
		p.camera(0, 0, 400 * unit, 0, 0, 0, 0, 1, 0)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 100)
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.blendMode(p.ADD)

		p.strokeShader(fogLines)
		fogLines.setUniform("fogNear", 1000 * unit)
		fogLines.setUniform("fogFar", 3000 * unit)

		gridSize = (960 * unit) / gridCount
		p.push()
		const half = gridSize * gridCount * 0.5
		p.translate(-half, -half, -half)

		p.noFill()
		for (let i = 0; i < lines.length; i++) {
			const l = lines[i]
			updateLine(l)
			showLine(l)
			// Removing while iterating skips the next line, as in the original
			if (l.remove) lines.splice(i, 1)
		}
		p.pop()
		p.blendMode(p.BLEND)

		while (lines.length < linesCount) addLine()
	}

	const addLine = (): void => {
		lines.push({
			x: p.floor(p.random(gridCount)) * gridSize,
			y: p.floor(p.random(gridCount)) * gridSize,
			z: p.floor(p.random(gridCount)) * gridSize,
			vel: p.random(4) * unit,
			detColor: p.random(0.001) / unit,
			timeLife: p.random(6, 8),
			time: 0,
			remove: false,
			points: [],
		})
	}

	const updateLine = (l: Line): void => {
		l.time += 1 / 60
		if (l.time > l.timeLife) l.remove = true

		const a1 =
			p.noise(des1 + l.x * det, des1 + l.y * det, des1 + l.z * det) * p.TAU * 4
		const a2 =
			p.noise(des2 + l.x * det, des2 + l.y * det, des2 + l.z * det) * p.TAU * 4
		l.x += p.cos(a1) * p.cos(a2) * l.vel
		l.y += p.cos(a1) * p.sin(a2) * l.vel
		l.z += p.sin(a1) * l.vel
		const col = getInterpolatedColor(
			p,
			colors,
			p.noise(l.x * l.detColor, l.y * l.detColor, l.z * l.detColor) *
				colors.length *
				2,
		)
		col.setAlpha(250)
		l.points.push({ x: l.x, y: l.y, z: l.z, col })
		if (l.points.length > 10) l.points.shift()
	}

	const showLine = (l: Line): void => {
		p.beginShape()
		for (const pt of l.points) {
			p.stroke(pt.col)
			p.vertex(pt.x, pt.y, pt.z)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
			generate()
		},
		algorithmName: "pelines3d002",
	})
}

new p5(sketch)
