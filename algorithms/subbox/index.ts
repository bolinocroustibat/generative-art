import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960

type Cell = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = value % n
		const c1 = p.color(colors[p.floor(v) % n])
		const c2 = p.color(colors[p.floor(v + 1) % n])
		return p.lerpColor(c1, c2, v % 1)
	}

	// A quadtree of cubes seen from very close with a wide lens: big cubes sink back,
	// small ones rise toward the viewer, some drawn solid and some as wireframes
	const generate = (): void => {
		p.randomSeed(seed)
		// Sizes follow the height, like Processing's vertical field of view
		const unit = p.height / DESIGN_SIZE
		const width = DESIGN_SIZE * unit

		// Processing's default camera, with the sketch's wide perspective
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		const fov = p.PI / 1.25
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 10, cameraZ * 10)

		p.background(getColor(p.random(colors.length * 2)))
		// Processing's lights()
		p.ambientLight(128)
		p.directionalLight(128, 128, 128, 0, 0, -1)
		p.push()
		p.translate(0, 0, width * 0.75)

		const cells: Cell[] = [{ x: 0, y: 0, s: width * 4 }]
		const sub = p.floor(p.random(2000, 6000))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(cells.length) * p.random(0.5, 1))
			const q = cells[ind]
			const ms = q.s * 0.5
			cells.push({ x: q.x - ms * 0.5, y: q.y - ms * 0.5, s: ms })
			cells.push({ x: q.x + ms * 0.5, y: q.y - ms * 0.5, s: ms })
			cells.push({ x: q.x + ms * 0.5, y: q.y + ms * 0.5, s: ms })
			cells.push({ x: q.x - ms * 0.5, y: q.y + ms * 0.5, s: ms })
			cells.splice(ind, 1)
		}

		for (const q of cells) {
			const dd = width * 0.5 - q.s * 0.5
			p.push()
			if (p.random(1) < 0.4) {
				p.noFill()
				p.strokeWeight(p.random(1, 3) * unit)
				p.stroke(getColor(p.random(colors.length)))
			} else {
				p.noStroke()
				p.fill(getColor(p.random(colors.length)))
			}
			p.translate(q.x, q.y, -dd)
			p.box(q.s)
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "subbox",
	})
}

new p5(sketch)
