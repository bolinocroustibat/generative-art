import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 600 x 600 P3D
const DESIGN_SIZE = 600
const ROOM = 2000

// Ten spheres in a Cornell box, each circled by thirty small cubes. The original sent the scene
// to the Sunflow ray tracer (joons) with global illumination; here p5 lights stand in for it.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		p.noLoop()
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.redraw()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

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
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		const dw = p.width / unit
		const dh = p.height / unit
		p.background(0)
		p.noStroke()

		// Processing's default camera for this canvas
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

		for (let i = 0; i < 10; i++) {
			p.push()
			p.translate(
				p.random(-dw * 0.4, dw * 0.4),
				p.random(-dh * 0.4, dh * 0.4),
				p.random(100),
			)
			const col = rcol()
			p.fill(col)
			p.specularMaterial(30)
			p.shininess(4)
			const tt = p.random(10, 200)
			p.sphere(tt, 64, 48)
			for (let j = 0; j < 30; j++) {
				p.push()
				p.rotateX(p.random(p.TWO_PI))
				p.rotateY(p.random(p.TWO_PI))
				p.rotateZ(p.random(p.TWO_PI))
				p.translate(tt * 1.5, 0, 0)
				p.fill(col)
				p.box(10)
				p.pop()
			}
			p.pop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "perurumrum",
	})
}

new p5(sketch)
