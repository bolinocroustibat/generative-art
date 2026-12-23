import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { Batch, cameraMatrix } from "./batch.ts"

// The original is 1280 x 720: the camera keeps its vertical framing on any canvas
const DESIGN_HEIGHT = 720
const TEXTURE_SIZE = 2048

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	const batch = new Batch()

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		render()
	}

	const getColor = (value: number): p5.Color => {
		const v = value % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}

	// A lathe whose radius goes from s1 at both ends to s2 in the middle, one color per band
	const colum = (
		cx: number,
		cz: number,
		s1: number,
		s2: number,
		h: number,
		res: number,
	): void => {
		const res1 = res
		const res2 = res * 2
		for (let j = 0; j < res2; j++) {
			const h1 = p.map(j, 0, res2, -h, h)
			const h2 = p.map(j + 1, 0, res2, -h, h)
			const r1 = p.map(
				p.abs(p.cos(p.map(j, 0, res2, -p.HALF_PI, p.HALF_PI))),
				0,
				1,
				s1,
				s2,
			)
			const r2 = p.map(
				p.abs(p.cos(p.map(j + 1, 0, res2, -p.HALF_PI, p.HALF_PI))),
				0,
				1,
				s1,
				s2,
			)
			const c = getColor(p.random(colors.length))
			const r = p.red(c) / 255
			const g = p.green(c) / 255
			const b = p.blue(c) / 255
			for (let i = 0; i < res1; i++) {
				const a1 = (i / res1) * p.TWO_PI
				const a2 = ((i + 1) / res1) * p.TWO_PI
				const x1 = cx + Math.cos(a1) * r1
				const z1 = cz + Math.sin(a1) * r1
				const x2 = cx + Math.cos(a2) * r1
				const z2 = cz + Math.sin(a2) * r1
				const x3 = cx + Math.cos(a2) * r2
				const z3 = cz + Math.sin(a2) * r2
				const x4 = cx + Math.cos(a1) * r2
				const z4 = cz + Math.sin(a1) * r2
				batch.vertex(x1, h1, z1, r, g, b)
				batch.vertex(x2, h1, z2, r, g, b)
				batch.vertex(x3, h2, z3, r, g, b)
				batch.vertex(x1, h1, z1, r, g, b)
				batch.vertex(x3, h2, z3, r, g, b)
				batch.vertex(x4, h2, z4, r, g, b)
			}
		}
	}

	const render = (): void => {
		p.noiseSeed(seed)
		p.randomSeed(seed)
		const gl = p.drawingContext as WebGL2RenderingContext

		p.background(getColor(p.random(colors.length)))

		// perspective() changes the lens only: the eye stays at the default distance
		const fov = p.PI / p.random(1.1, 3)
		const cameraZ = DESIGN_HEIGHT / 2 / p.tan(fov / 2)
		const eyeZ = DESIGN_HEIGHT / 2 / p.tan(p.PI / 6)
		const aspect = p.width / p.height
		const rotation = p.random(p.TWO_PI)
		const matrix = cameraMatrix(
			fov,
			aspect,
			eyeZ,
			cameraZ / 100,
			cameraZ * 100,
			rotation,
		)

		const size = TEXTURE_SIZE
		const sub = p.floor(p.random(8, 20))
		const h = p.random(80, 300)

		const texture = p.createGraphics(size, size)
		texture.pixelDensity(1)
		const sss = size / sub
		texture.noStroke()
		for (let j = 0; j < sub; j++) {
			for (let i = 0; i < sub; i++) {
				texture.fill(getColor(p.random(colors.length / 2)))
				texture.rect(i * sss, j * sss, sss, sss)
			}
		}

		const count = p.pow(sub, 1.8)
		for (let i = 0; i < count; i++) {
			const x = p.floor(p.random(sub))
			const y = p.floor(p.random(sub))
			const s = p.floor(p.random(1, 4))
			const sb = p.floor(p.random(s, s * 10))

			const s1 = sss * s
			const s2 = s1 * p.random(0.04, 0.3)
			batch.clear()
			colum(x * sss - size / 2, y * sss - size / 2, s1, s2, h, 80)
			batch.draw(gl, matrix)

			texture.fill(255, 0, 0)
			texture.ellipse(x * sss, y * sss, sss * 0.5, sss * 0.5)

			for (let j = 0; j < sb; j++) {
				const ss = p.map(j, 0, sb, 1, 0) * s * sss
				texture.fill(getColor(p.random(colors.length)))
				texture.ellipse(x * sss, y * sss, ss, ss)
			}
		}

		// Floor and ceiling share the texture
		p.perspective(fov, aspect, cameraZ / 100, cameraZ * 100)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		p.noStroke()
		p.rotateZ(rotation)
		for (const y of [-h, h]) {
			p.push()
			p.translate(0, y, 0)
			p.rotateX(p.HALF_PI)
			p.texture(texture)
			p.plane(size, size)
			p.pop()
		}
		texture.remove()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			render()
		},
		algorithmName: "fieeee",
	})
}

new p5(sketch)
