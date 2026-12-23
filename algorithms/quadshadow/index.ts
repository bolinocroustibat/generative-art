import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import toonFragment from "./toon.frag?raw"
import toonVertex from "./toon.vert?raw"

type Square = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let toon: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL only to run the grain shader on every shape; drawn in 2D Processing coordinates
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		toon = p.createShader(toonVertex, toonFragment)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(240)

		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		p.shader(toon)

		// The Processing sketch was 960 px wide
		const unit = p.width / 960

		const cc = p.floor(p.random(20, 80))
		const points: Square[] = []
		for (let c = 0; c < cc; c++) {
			const ss = p.width / p.floor(2 ** p.floor(p.random(3, 8)))
			let xx = p.random(p.width)
			let yy = p.random(p.height)
			xx -= xx % ss
			yy -= yy % ss
			points.push({ x: xx, y: yy, s: ss })
		}

		const mx = p.width * p.random(-2, 2) * p.random(1)
		const my = p.height * p.random(-2, 2) * p.random(1)
		const maxb = p.random(0.4, 1.5)

		for (const { x: xx, y: yy, s: ss } of points) {
			const b = ss * maxb
			const col = getRandomColor(p, colors)
			const cx = xx + ss * 0.5
			const cy = yy + ss * 0.5
			const dis = p.dist(cx, cy, mx, my)
			const d = dis / (200 * unit)
			const ang = p.atan2(cy - my, cx - mx)

			const ps: [number, number][] = [
				[xx, yy],
				[xx + ss, yy],
				[xx + ss, yy + ss],
				[xx, yy + ss],
			]

			let mix = p.map((ang + p.TWO_PI) % p.HALF_PI, 0, p.HALF_PI, 0.001, 0.999)
			mix = mix ** 1.2
			const shd1 = p.lerp(220, 140, mix)
			const shd2 = p.lerp(140, 220, mix)

			// Java's int() truncates toward zero
			const sel = Math.trunc(6 + ang / p.HALF_PI) % 4
			const dx = p.cos(ang) * b * d
			const dy = p.sin(ang) * b * d

			const i1 = (sel + 3) % 4
			const i2 = (sel + 4) % 4
			const i3 = (sel + 5) % 4

			shadow(ps[i1], ps[i2], dx, dy, col, shd1)
			shadow(ps[i2], ps[i3], dx, dy, col, shd2)

			// Drawn twice like the original, to thicken the grain
			square(xx, yy, ss, col)
			square(xx, yy, ss, col)
		}

		p.resetShader()
		p.pop()
		gl.enable(gl.DEPTH_TEST)
	}

	const withAlpha = (col: p5.Color, alpha: number): p5.Color =>
		p.color(p.red(col), p.green(col), p.blue(col), alpha)

	const shadow = (
		a: [number, number],
		b: [number, number],
		dx: number,
		dy: number,
		col: p5.Color,
		alpha: number,
	): void => {
		p.beginShape()
		p.fill(withAlpha(col, alpha))
		p.vertex(a[0], a[1])
		p.vertex(b[0], b[1])
		p.fill(withAlpha(col, 0))
		p.vertex(b[0] + dx, b[1] + dy)
		p.vertex(a[0] + dx, a[1] + dy)
		p.endShape(p.CLOSE)
	}

	const square = (x: number, y: number, s: number, col: p5.Color): void => {
		p.fill(col)
		p.beginShape()
		p.vertex(x, y)
		p.vertex(x + s, y)
		p.vertex(x + s, y + s)
		p.vertex(x, y + s)
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "quadshadow",
	})
}

new p5(sketch)
