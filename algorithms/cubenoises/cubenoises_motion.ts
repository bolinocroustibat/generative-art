import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Square = { x: number; y: number; s: number }
type Cube = {
	x: number
	y: number
	rx: number
	ry: number
	rz: number
	geometry: p5.Geometry | null
	phase: number
}

// The largest tilt of a cube away from its still pose, in radians
const WOBBLE = 0.3

// Moving version of cubenoises: the same noise-colored cubes in their squares, each tilting
// gently back and forth on two axes a quarter turn apart, so its axis traces a small circle and
// its hidden faces slowly come into view. Each cube has its own timing. At time 0 it is the
// still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let background: Rgb = [0, 0, 0]
	let cubes: Cube[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	// Palette color at a fractional position, blending neighbors (0-255 channels)
	const getColor = (v: number): Rgb => {
		const n = rgbColors.length
		const value = Math.abs(v) % n
		const a = rgbColors[Math.floor(value) % n]
		const b = rgbColors[Math.floor(value + 1) % n]
		const t = value % 1
		return [
			a[0] + (b[0] - a[0]) * t,
			a[1] + (b[1] - a[1]) * t,
			a[2] + (b[2] - a[2]) * t,
		]
	}

	const build = (): void => {
		for (const cube of cubes) {
			if (cube.geometry) p.freeGeometry(cube.geometry)
		}
		cubes = []
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rgbColors[p.floor(p.random(rgbColors.length))]

		// A square covering the canvas, centered
		const root = p.max(p.width, p.height)
		const squares: Square[] = [
			{ x: (p.width - root) / 2, y: (p.height - root) / 2, s: root },
		]

		const sub = p.floor(p.random(200))
		for (let j = 0; j < sub; j++) {
			const ind = p.floor(p.random(squares.length))
			const r = squares[ind]
			const ms = r.s * 0.5
			squares.push({ x: r.x, y: r.y, s: ms })
			squares.push({ x: r.x + ms, y: r.y, s: ms })
			squares.push({ x: r.x + ms, y: r.y + ms, s: ms })
			squares.push({ x: r.x, y: r.y + ms, s: ms })
			squares.splice(ind, 1)
		}

		// Noise frequencies were tuned for a 960 px canvas
		const scale = 960 / root
		for (const r of squares) {
			cubes.push(
				buildCube(
					r.x + r.s * 0.5,
					r.y + r.s * 0.5,
					r.s * p.random(0.4, 0.5),
					scale,
				),
			)
		}

		// Motion only, after every draw of the still
		for (const cube of cubes) cube.phase = p.random(p.TWO_PI)
	}

	const buildCube = (
		xx: number,
		yy: number,
		ss: number,
		scale: number,
	): Cube => {
		const cube: Cube = {
			// WEBGL puts the origin at the center of the canvas
			x: xx - p.width / 2,
			y: yy - p.height / 2,
			rx: p.random(p.TAU),
			ry: p.random(p.TAU),
			rz: p.random(p.TAU),
			geometry: null,
			phase: 0,
		}

		p.random(0.01) // det, for holes that are not drawn
		p.random(100000) // des
		const detc = p.random(0.01) * scale
		const desc = p.random(10000)
		const size = ss * 0.5
		p.random(rgbColors.length) // a stroke color, never used

		const res = p.constrain(p.ceil(ss / 4), 2, 128)
		const geometry = new p5.Geometry(1, 1)
		// Per-vertex colors: not in the p5 typings, read it at runtime
		const vertexColors: unknown = Reflect.get(geometry, "vertexColors")
		if (!Array.isArray(vertexColors)) return cube

		// Each face is a grid of (res + 1)^2 vertices colored with the noise at that point
		for (let axis = 0; axis < 3; axis++) {
			const u = (axis + 1) % 3
			const v = (axis + 2) % 3
			for (const side of [-size, size]) {
				const first = geometry.vertices.length
				for (let j = 0; j <= res; j++) {
					for (let i = 0; i <= res; i++) {
						const position = [0, 0, 0]
						position[axis] = side
						position[u] = -size + (2 * size * i) / res
						position[v] = -size + (2 * size * j) / res
						geometry.vertices.push(
							p.createVector(position[0], position[1], position[2]),
						)
						geometry.vertexNormals.push(p.createVector(0, 0, 1))
						const rgb = getColor(
							p.noise(
								desc + position[0] * detc,
								desc + position[1] * detc,
								desc + position[2] * detc,
							) *
								rgbColors.length *
								2,
						)
						vertexColors.push(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, 1)
					}
				}
				const at = (j: number, i: number): number => first + j * (res + 1) + i
				for (let j = 0; j < res; j++) {
					for (let i = 0; i < res; i++) {
						geometry.faces.push([at(j, i), at(j, i + 1), at(j + 1, i + 1)])
						geometry.faces.push([at(j, i), at(j + 1, i + 1), at(j + 1, i)])
					}
				}
			}
		}
		cube.geometry = geometry
		return cube
	}

	p.draw = (): void => {
		if (cubes.length === 0) return
		const loop = loopPhase(p)

		p.background(background[0], background[1], background[2])
		p.noStroke()
		for (const cube of cubes) {
			if (!cube.geometry) continue
			p.push()
			p.translate(cube.x, cube.y)
			// Two swings a quarter turn apart, both zero at time 0
			p.rotateX((Math.sin(loop + cube.phase) - Math.sin(cube.phase)) * WOBBLE)
			p.rotateY((Math.cos(loop + cube.phase) - Math.cos(cube.phase)) * WOBBLE)
			p.rotateX(cube.rx)
			p.rotateY(cube.ry)
			p.rotateZ(cube.rz)
			p.model(cube.geometry)
			p.pop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "cubenoises/cubenoises_motion",
	})
}

new p5(sketch)
