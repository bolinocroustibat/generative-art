import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of muritos: the same grid of walls, built once into one model, turns slowly
// about the view axis, out by a fraction of a radian and back. At time 0 it is the still's
// picture; it loops.

// Largest turn about the view axis, in radians
const TURN = 0.35

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let walls: p5.Geometry | null = null
	let background: p5.Color
	let fov = 1
	let turns: [number, number, number] = [0, 0, 0]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): Rgb => {
		const c = getRandomColor(p, colors)
		return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255]
	}

	const build = (): void => {
		p.randomSeed(seed)
		if (walls) p.freeGeometry(walls)
		walls = null

		background = getRandomColor(p, colors)
		fov = p.PI / p.random(1.02, 2.6)

		// Drawn in a 960 x 960 space
		const unit = p.height / 960
		const size = p.max(p.width, p.height)

		const mr = p.HALF_PI * 0.14
		turns = [p.random(-mr, mr), p.random(-mr, mr), p.random(p.TWO_PI)]

		const cc = p.floor(p.random(8, 160))
		const ss = (size * 4) / cc
		const a1 = p.random(0.6, 0.95)
		const a2 = p.random(0.1, 0.3)
		p.noStroke()
		// Unused fill pick, kept for the random sequence
		rcol()

		const geometry = new p5.Geometry(1, 1)
		const vertexColors: number[] = []
		const faces: number[][] = []
		const quad = (corners: [number, number, number][], tints: Rgb[]): void => {
			const base = geometry.vertices.length
			for (let k = 0; k < 4; k++) {
				const [x, y, z] = corners[k]
				geometry.vertices.push(p.createVector(x, y, z))
				vertexColors.push(...tints[k], 1)
			}
			faces.push([base, base + 1, base + 2], [base, base + 2, base + 3])
		}

		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				let ww = ss * a1
				let hh = ss * a2
				if ((i + j) % 2 === 0) {
					ww = hh
					hh = ss * a1
				}
				const x = (i - cc * 0.5) * ss
				const y = (j - cc * 0.5) * ss
				const z = -ss * 3 + 200 * unit
				const c1 = rcol()
				const c2 = rcol()
				const mw = ww * 0.5
				const mh = hh * 0.5
				const md = ss * 3
				const ms = ss * 0.5
				// Front face
				quad(
					[
						[x - mw, y - mh, z + md],
						[x + mw, y - mh, z + md],
						[x + mw, y + mh, z + md],
						[x - mw, y + mh, z + md],
					],
					[c1, c1, c1, c1],
				)
				// Back face
				quad(
					[
						[x - ms, y - ms, z - md],
						[x + ms, y - ms, z - md],
						[x + ms, y + ms, z - md],
						[x - ms, y + ms, z - md],
					],
					[c2, c2, c2, c2],
				)
				// Sides, from the back color to the front color
				const sides: [number, number, number, number][] = [
					[-ms, -ms, +ms, -ms],
					[-ms, +ms, +ms, +ms],
					[-ms, -ms, -ms, +ms],
					[+ms, -ms, +ms, +ms],
				]
				const fronts: [number, number, number, number][] = [
					[+mw, -mh, -mw, -mh],
					[+mw, +mh, -mw, +mh],
					[-mw, +mh, -mw, -mh],
					[+mw, +mh, +mw, -mh],
				]
				for (let k = 0; k < 4; k++) {
					const [bx1, by1, bx2, by2] = sides[k]
					const [fx1, fy1, fx2, fy2] = fronts[k]
					quad(
						[
							[x + bx1, y + by1, z - md],
							[x + bx2, y + by2, z - md],
							[x + fx1, y + fy1, z + md],
							[x + fx2, y + fy2, z + md],
						],
						[c2, c2, c1, c1],
					)
				}
			}
		}
		geometry.faces = faces
		// vertexColors is missing from the p5 typings
		Object.assign(geometry, { vertexColors })
		geometry.computeNormals()
		walls = geometry
	}

	p.draw = (): void => {
		if (!walls) return
		const phase = loopPhase(p)
		p.background(background)

		// Ambient light plus a light from the viewer
		p.ambientLight(128)
		p.directionalLight(128, 128, 128, 0, 0, -1)

		// The camera stays at its default place; only the projection changes
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 100)

		p.push()
		p.noStroke()
		p.rotateZ((TURN * (1 - Math.cos(phase))) / 2)
		p.rotateX(turns[0])
		p.rotateY(turns[1])
		p.rotateZ(turns[2])
		p.model(walls)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "muritos_motion",
	})
}

new p5(sketch)
