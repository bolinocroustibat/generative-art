import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960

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

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[Math.floor(v) % colors.length])
		const c2 = p.color(colors[Math.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, v % 1)
	}

	const withAlpha = (c: p5.Color, alpha: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), alpha)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		p.background("#0A0D0B")
		p.noStroke()
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)

		const fov = p.PI / 3
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 100)

		p.push()
		// Screen-space origin at the top-left
		p.translate(-p.width / 2, -p.height / 2)

		const top = withAlpha(rcol(), 40)
		const bottom = withAlpha(rcol(), 40)
		p.beginShape(p.QUADS)
		p.fill(top)
		p.vertex(0, 0)
		p.vertex(p.width, 0)
		p.fill(bottom)
		p.vertex(p.width, p.height)
		p.vertex(0, p.height)
		p.endShape()

		p.translate(p.width * 0.5, p.height * 0.7)
		p.scale(p.min(p.width, p.height) / SPACE)

		p.rotateX(p.PI * p.random(-0.05, 0.05))
		p.rotateY(p.PI * p.random(-0.05, 0.05))
		p.rotateZ(p.PI * p.random(-0.05, 0.05))

		// Far trails of growing dots
		p.push()
		p.translate(0, 0, -2000)
		for (let i = 0; i < 100; i++) {
			let x = SPACE * p.random(-0.5, 0.5) * 4
			let y = SPACE * p.random(-0.5, 0.5) * 4
			const ic = p.random(colors.length)
			const dc = p.random(0.004)
			let da = p.random(-0.1, 0.1) * 0.2
			const ma = p.random(0.999, 1.001)
			const ss = p.random(8, 20)
			let ang = p.random(p.TAU)
			for (let j = 0; j < 100; j++) {
				const s = p.map(j, 0, 100, 0.1, 1) ** 2 * ss
				da *= ma
				ang += da
				x += p.cos(ang)
				y += p.sin(ang)
				p.fill(getColor(ic + dc * j))
				p.ellipse(x, y, s, s, 12)
			}
		}
		p.pop()

		const detType = p.random(0.01)
		const desType = p.random(1000)

		for (let i = 0; i < 900; i++) {
			let x = p.random(-1, 1) * SPACE * 0.8
			let y = p.random(-1, 1) * SPACE * 0.8
			let z = p.random(-1, 1) * SPACE * 0.01
			x -= x % 10
			y -= y % 10
			z -= z % 10

			let type =
				p.noise(
					desType + x * detType,
					desType + y * detType,
					desType + z * detType,
				) * 4
			type -= (type % 1) ** 0.2
			const col = getColor(type)
			const s = (type + 1) * 20

			p.push()
			p.translate(x, y, z)
			p.rotateX(p.PI * p.random(0.15, 0.3))
			p.fill(0)
			p.ellipse(0, 1, s * 0.6, s * 0.6, 24)
			p.fill(col)
			p.ellipse(0, 0, s * 0.6, s * 0.6, 24)
			p.random(p.TAU)
			p.random(colors.length)
			p.random(0.04)
			p.random(1)
			p.pop()
		}

		p.pop()
		gl.enable(gl.DEPTH_TEST)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "floreros",
	})
}

new p5(sketch)
