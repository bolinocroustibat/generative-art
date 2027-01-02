import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of pelines3d: the same glowing flow lines through a cube, built once. The camera
// swings slowly around the cube's center, turning one way and tipping a little, then comes back.
// At time 0 it is the still's picture; it loops.

// Swing of the turn about the vertical axis, and of the tilt, in radians
const TURN = 0.3
const TILT = 0.1

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let unit = 1
	let lines: p5.Geometry | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(9999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Drawn in a 960 x 540 space: keep its vertical framing
		unit = p.height / 540

		const cc = 8
		const ss = (960 * unit) / cc
		const det = p.random(0.001) / unit
		const des1 = p.random(10000)
		const des2 = p.random(10000)
		const vel = 10 * unit
		const detColor = p.random(0.001) / unit

		// The lines never change: stored once in a geometry with a stroke color per vertex, turned
		// each frame
		if (lines) p.freeGeometry(lines)
		const geometry = new p5.Geometry(1, 1)
		// Edges and per-vertex stroke colors: not in the p5 typings, read them at runtime
		const edges: unknown = Reflect.get(geometry, "edges")
		const strokeColors: unknown = Reflect.get(geometry, "vertexStrokeColors")
		if (!Array.isArray(edges) || !Array.isArray(strokeColors)) return
		// Centered on the cube
		const offset = -ss * cc * 0.5
		const addVertex = (x: number, y: number, z: number, c: p5.Color): void => {
			geometry.vertices.push(p.createVector(x + offset, y + offset, z + offset))
			geometry.vertexNormals.push(p.createVector(0, 0, 1))
			strokeColors.push(
				p.red(c) / 255,
				p.green(c) / 255,
				p.blue(c) / 255,
				p.alpha(c) / 255,
			)
		}
		// The first vertex of each line keeps the stroke of the previous line
		let stroke = p.color(250, 20, 0, 80)
		for (let i = 0; i < 500; i++) {
			let xx = p.floor(p.random(cc)) * ss
			let yy = p.floor(p.random(cc)) * ss
			let zz = p.floor(p.random(cc)) * ss
			addVertex(xx, yy, zz, stroke)
			for (let j = 0; j < 100; j++) {
				const a1 =
					p.noise(des1 + xx * det, des1 + yy * det, des1 + zz * det) * p.TAU * 4
				const a2 =
					p.noise(des2 + xx * det, des2 + yy * det, des2 + zz * det) * p.TAU * 4
				xx += p.cos(a1) * p.cos(a2) * vel
				yy += p.cos(a1) * p.sin(a2) * vel
				zz += p.sin(a1) * vel
				stroke = getInterpolatedColor(
					p,
					colors,
					p.noise(xx * detColor, yy * detColor, zz * detColor) *
						colors.length *
						2,
				)
				const last = geometry.vertices.length - 1
				addVertex(xx, yy, zz, stroke)
				edges.push([last, last + 1])
			}
		}
		lines = geometry
	}

	p.draw = (): void => {
		if (!lines) return
		const phase = loopPhase(p)
		p.background(0)
		// Looking at the origin from 400 units away
		p.perspective(p.PI / 3, p.width / p.height, 4 * unit, 40000 * unit)
		p.camera(0, 0, 400 * unit, 0, 0, 0, 0, 1, 0)

		p.push()
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.blendMode(p.ADD)
		p.rotateY(((1 - Math.cos(phase)) / 2) * TURN)
		p.rotateX(Math.sin(phase) * TILT)
		p.noFill()
		p.stroke(255)
		p.strokeWeight(1)
		p.model(lines)
		p.pop()
		p.blendMode(p.BLEND)
		gl.enable(gl.DEPTH_TEST)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
			build()
		},
		algorithmName: "pelines3d_motion",
	})
}

new p5(sketch)
