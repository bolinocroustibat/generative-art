import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The six faces of a unit box, four corners each, in the original's vertex order
const FACES: number[][][] = [
	[
		[-1, -1, -1],
		[1, -1, -1],
		[1, 1, -1],
		[-1, 1, -1],
	],
	[
		[-1, -1, 1],
		[1, -1, 1],
		[1, 1, 1],
		[-1, 1, 1],
	],
	[
		[-1, -1, -1],
		[1, -1, -1],
		[1, -1, 1],
		[-1, -1, 1],
	],
	[
		[-1, 1, -1],
		[1, 1, -1],
		[1, 1, 1],
		[-1, 1, 1],
	],
	[
		[1, -1, -1],
		[1, 1, -1],
		[1, 1, 1],
		[1, -1, 1],
	],
	[
		[-1, -1, -1],
		[-1, 1, -1],
		[-1, 1, 1],
		[-1, -1, 1],
	],
]

const GROUPS = 20

const sketch = (p: p5) => {
	let seed: number
	let palette: number[][] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const colors = await getColorPalette()
		palette = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		const fov = p.PI / p.random(1, 3)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 10, cameraZ * 10)

		p.push()
		p.translate(0, 0, (-400 * p.height) / 960)
		for (let c = 0; c < GROUPS; c++) drawGroup()
		p.pop()
	}

	const drawGroup = (): void => {
		p.push()
		p.rotateX(p.random(p.TWO_PI))
		p.rotateY(p.random(p.TWO_PI))
		p.rotateZ(p.random(p.TWO_PI))
		p.noStroke()

		const cc = p.floor(p.random(4, 140))
		const ss = (p.width * 1.4) / cc
		const dd = cc * 0.5 * ss
		const ms = ss * 0.8 * 0.5

		// The original sets a fill that every vertex then overrides
		p.random(palette.length)

		const geometry = new p5.Geometry(1, 1)
		// Per-vertex colors: not in the p5 typings, read it at runtime
		const vertexColors: unknown = Reflect.get(geometry, "vertexColors")
		if (!Array.isArray(vertexColors)) {
			p.pop()
			return
		}
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const x = ss * i - dd
				const y = ss * (j - i) - dd
				const z = ss * i - dd
				for (const face of FACES) {
					const first = geometry.vertices.length
					for (const corner of face) {
						geometry.vertices.push(
							p.createVector(
								x + corner[0] * ms,
								y + corner[1] * ms,
								z + corner[2] * ms,
							),
						)
						geometry.vertexNormals.push(p.createVector(0, 0, 1))
						const rgb = getColor(p.random(palette.length))
						vertexColors.push(rgb[0], rgb[1], rgb[2], 1)
					}
					geometry.faces.push([first, first + 1, first + 2])
					geometry.faces.push([first, first + 2, first + 3])
				}
			}
		}
		p.model(geometry)
		p.freeGeometry(geometry)
		p.pop()
	}

	// getColor of the original, on RGB values in 0..1
	const getColor = (value: number): number[] => {
		const v = p.abs(value) % palette.length
		const c1 = palette[p.floor(v)]
		const c2 = palette[p.floor(v + 1) % palette.length]
		const t = v % 1
		return c1.map((c, i) => c + (c2[i] - c) * t)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "starmod",
	})
}

new p5(sketch)
