import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The six faces of a unit box, four corners each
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

type Group = {
	rx: number
	ry: number
	rz: number
	geometry: p5.Geometry | null
	// Whole turns per loop, signed
	direction: number
}

// Moving version of starmod: the same lattices of cubes, each turning one or two whole turns per
// loop around the line of sight, clockwise or counterclockwise, so the tunnel they form twists
// through itself. The mixed speeds keep the groups from all reaching a half turn together.
// At time 0 it is the still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let palette: number[][] = []
	let fov = p.PI / 2
	let groups: Group[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		const colors = await getColorPalette()
		palette = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		for (const group of groups) {
			if (group.geometry) p.freeGeometry(group.geometry)
		}
		groups = []
		p.randomSeed(seed)

		fov = p.PI / p.random(1, 3)
		for (let c = 0; c < GROUPS; c++) groups.push(buildGroup())

		// Motion only, after every draw of the still
		for (const group of groups) {
			group.direction = p.random(1) < 0.5 ? -1 : 1
		}
		for (const group of groups) {
			group.direction *= p.random(1) < 0.5 ? 1 : 2
		}
	}

	const buildGroup = (): Group => {
		const group: Group = {
			rx: p.random(p.TWO_PI),
			ry: p.random(p.TWO_PI),
			rz: p.random(p.TWO_PI),
			geometry: null,
			direction: 1,
		}

		const cc = p.floor(p.random(4, 140))
		const ss = (p.width * 1.4) / cc
		const dd = cc * 0.5 * ss
		const ms = ss * 0.8 * 0.5

		// A fill that every vertex then overrides; kept for the same sequence
		p.random(palette.length)

		const geometry = new p5.Geometry(1, 1)
		// Per-vertex colors: not in the p5 typings, read it at runtime
		const vertexColors: unknown = Reflect.get(geometry, "vertexColors")
		if (!Array.isArray(vertexColors)) return group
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
		group.geometry = geometry
		return group
	}

	// Palette lerp on RGB values in 0..1
	const getColor = (value: number): number[] => {
		const v = Math.abs(value) % palette.length
		const c1 = palette[Math.floor(v)]
		const c2 = palette[Math.floor(v + 1) % palette.length]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.draw = (): void => {
		if (groups.length === 0) return

		const loop = loopPhase(p)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 10, cameraZ * 10)

		p.background(0)
		p.push()
		p.translate(0, 0, (-400 * p.height) / 960)
		p.noStroke()
		for (const group of groups) {
			if (!group.geometry) continue
			p.push()
			// The turn around the line of sight comes before the group's own orientation
			p.rotateZ(group.direction * loop)
			p.rotateX(group.rx)
			p.rotateY(group.ry)
			p.rotateZ(group.rz)
			p.model(group.geometry)
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "starmod/starmod_motion",
	})
}

new p5(sketch)
