import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of perurumrum: the same ten spheres in the lit room. Each sphere floats on a
// small circle of its own, and its cloud of cubes sways about the vertical axis. At time 0 it is
// the still's picture; it loops.

// Drawn in a 600 x 600 space, scaled to the canvas
const DESIGN_SIZE = 600
const ROOM = 2000
// Radius of each sphere's floating circle, in design units
const FLOAT = 22
// Swing of each cube cloud, in radians
const SWAY = 0.5

type Cube = { rx: number; ry: number; rz: number }

type Sphere = {
	x: number
	y: number
	z: number
	col: p5.Color
	tt: number
	cubes: Cube[]
	// Motion: phases of the floating circle and of the sway
	floatPhase: number
	swayPhase: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let spheres: Sphere[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	// The still's random calls, in its order, then the motion's
	const build = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		const dw = p.width / unit
		const dh = p.height / unit
		spheres = []
		for (let i = 0; i < 10; i++) {
			const x = p.random(-dw * 0.4, dw * 0.4)
			const y = p.random(-dh * 0.4, dh * 0.4)
			const z = p.random(100)
			const col = rcol()
			const tt = p.random(10, 200)
			const cubes: Cube[] = []
			for (let j = 0; j < 30; j++) {
				cubes.push({
					rx: p.random(p.TWO_PI),
					ry: p.random(p.TWO_PI),
					rz: p.random(p.TWO_PI),
				})
			}
			spheres.push({ x, y, z, col, tt, cubes, floatPhase: 0, swayPhase: 0 })
		}
		for (const s of spheres) {
			s.floatPhase = p.random(p.TWO_PI)
			s.swayPhase = p.random(p.TWO_PI)
		}
	}

	const wall = (
		col: [number, number, number],
		x: number,
		y: number,
		z: number,
		rx: number,
		ry: number,
	): void => {
		p.push()
		p.translate(x, y, z)
		p.rotateX(rx)
		p.rotateY(ry)
		p.fill(col[0], col[1], col[2])
		p.plane(ROOM, ROOM)
		p.pop()
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		p.background(0)
		p.noStroke()

		// A camera at the distance where the canvas fills a 60° field of view
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.perspective(p.PI / 3, p.width / p.height, eyeZ / 10, eyeZ * 10)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)

		p.scale(unit)
		p.translate(0, 0, -800)

		// Area light on the ceiling, soft fill like the global illumination
		p.ambientLight(70)
		p.pointLight(255, 250, 240, 0, -ROOM * 0.45, 0)
		p.pointLight(90, 90, 90, 0, 0, ROOM * 0.6)

		const h = ROOM / 2
		// Each plane faces into the room
		wall([235, 235, 235], 0, 0, -h, 0, 0)
		wall([235, 235, 235], 0, h, 0, p.HALF_PI, 0)
		wall([235, 235, 235], 0, -h, 0, -p.HALF_PI, 0)
		wall([200, 60, 60], -h, 0, 0, 0, p.HALF_PI)
		wall([60, 60, 200], h, 0, 0, 0, -p.HALF_PI)
		// The light panel itself
		p.push()
		p.translate(0, -h + 2, 0)
		p.rotateX(-p.HALF_PI)
		p.emissiveMaterial(255)
		p.fill(255)
		p.plane(ROOM * 0.3, ROOM * 0.3)
		p.pop()
		p.emissiveMaterial(0)

		for (const s of spheres) {
			const a = phase + s.floatPhase
			p.push()
			p.translate(
				s.x + FLOAT * (Math.cos(a) - Math.cos(s.floatPhase)),
				s.y + FLOAT * (Math.sin(a) - Math.sin(s.floatPhase)),
				s.z,
			)
			p.fill(s.col)
			p.specularMaterial(30)
			p.shininess(4)
			p.sphere(s.tt, 64, 48)
			p.rotateY(SWAY * (Math.sin(phase + s.swayPhase) - Math.sin(s.swayPhase)))
			for (const c of s.cubes) {
				p.push()
				p.rotateX(c.rx)
				p.rotateY(c.ry)
				p.rotateZ(c.rz)
				p.translate(s.tt * 1.5, 0, 0)
				p.fill(s.col)
				p.box(10)
				p.pop()
			}
			p.pop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "perurumrum_motion",
	})
}

new p5(sketch)
