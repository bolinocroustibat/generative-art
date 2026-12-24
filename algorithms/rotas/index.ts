import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import plumasUrl from "./plumas.png?url"

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let brush: p5.Image

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		brush = await p.loadImage(plumasUrl)
		seed = p.floor(p.random(999999))
		generate()
	}

	// Color at position v along the palette, blending neighbors
	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = p.color(colors[Math.floor(v) % n])
		const c2 = p.color(colors[Math.floor(v + 1) % n])
		return p.lerpColor(c1, c2, (v % 1) ** 0.6)
	}

	const tintWith = (c: p5.Color, alpha: number): void => {
		p.tint(p.red(c), p.green(c), p.blue(c), alpha)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(10)
		p.push()
		p.scale(p.min(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		p.imageMode(p.CENTER)
		const w = SPACE
		const h = SPACE
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.depthMask(false)
		gl.disable(gl.DEPTH_TEST)

		// Soft background of large faint feathers
		let detCol = p.random(0.0005)
		p.blendMode(p.BLEND)
		for (let i = 0; i < 1200; i++) {
			const x = p.random(w)
			const y = p.random(h)
			let sca = p.random(1.4) * p.random(1) * p.random(1) * 0.8
			if (p.dist(x, y, w * 0.5, h * 0.5) > w * 0.38) sca *= 0.8
			tintWith(
				getColor(p.noise(x * detCol, y * detCol) * 10 + p.random(1)),
				p.random(10),
			)
			p.image(brush, x, y, brush.width * sca, brush.height * sca)
		}

		// Packed rosettes of rotated feathers
		detCol = p.random(0.005)
		const detSca = p.random(0.01)
		const detAmp = p.random(0.01)
		const points: { x: number; y: number; z: number }[] = []
		for (let i = 0; i < 3400; i++) {
			let mult = 1
			if (p.random(1) < 0.3) mult = 0.1
			const x = p.random(w)
			const y = p.random(h)
			if (p.dist(x, y, w * 0.5, h * 0.5) > w * p.random(0.38, 0.7)) continue
			const amp =
				p.constrain(p.noise(x * detAmp, y * detAmp) * 20 - 12, 0, 1) * 0.1 + 0.9
			let sca = p.noise(x * detSca, y * detSca) ** 2 * p.random(0.5, 1)
			sca = sca ** 0.9 * amp * 0.8
			if (sca < 0.1) continue
			if (points.some((o) => p.dist(x, y, o.x, o.y) < (sca + o.z) * 0.28))
				continue

			const nc = p.noise(x * detCol, y * detCol) * colors.length * 2
			const cc = p.floor(p.random(4, 7))
			for (let k = 0; k < cc; k++) {
				p.push()
				p.translate(x, y)
				p.scale(1 - k * 0.02)
				p.rotateX(p.random(p.TWO_PI) * p.random(1))
				p.rotateY(p.random(p.TWO_PI) * p.random(1))
				p.rotateZ(p.random(p.TWO_PI) * p.random(1))
				const col = sca * 0.6 + nc + k * 0.5
				tintWith(getColor(col), p.random(255) * p.random(0.9, 1) * mult * 1.5)
				const ampSca = 0.3
				p.image(
					brush,
					0,
					0,
					brush.width * sca * ampSca,
					brush.height * sca * ampSca,
				)
				p.pop()
			}
			points.push({ x, y, z: sca * brush.width })
		}
		gl.depthMask(true)
		gl.enable(gl.DEPTH_TEST)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "rotas",
	})
}

new p5(sketch)
