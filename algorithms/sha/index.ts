import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// A cube split into octants again and again, seen in isometric view; about a third of the
// pieces are drawn as flat unlit silhouettes, painted in list order without depth testing.
// Drawn in a 960 x 960 space scaled to the canvas.

type Cube = { x: number; y: number; z: number; w: number; h: number; d: number }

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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const scale = p.min(p.width, p.height) / 960
		const size = p.max(p.width, p.height)

		p.background("#04000F")
		p.ortho(
			-p.width / 2,
			p.width / 2,
			-p.height / 2,
			p.height / 2,
			-size * 4,
			size * 4,
		)
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.push()
		p.scale(scale)
		p.rotateX(-Math.atan(Math.sin(p.radians(45))))
		p.rotateY(p.radians(45))

		const s = 960 * 0.6
		const cubes: Cube[] = [{ x: 0, y: 0, z: 0, w: s, h: s, d: s }]
		const sub = p.floor(p.random(10, 600))
		for (let i = 0; i < sub; i++) {
			const c = cubes[p.floor(p.random(cubes.length))]
			const mw1 = c.w * 0.5
			const mw2 = c.w - mw1
			const mh1 = c.h * 0.5
			const mh2 = c.h - mh1
			const md1 = c.d * 0.5
			const md2 = c.d - md1
			for (const [sz, dz] of [
				[-md1 * 0.5, md1],
				[md2 * 0.5, md2],
			]) {
				cubes.push({
					x: c.x - mw1 * 0.5,
					y: c.y - mh1 * 0.5,
					z: c.z + sz,
					w: mw1,
					h: mh1,
					d: dz,
				})
				cubes.push({
					x: c.x + mw2 * 0.5,
					y: c.y - mh1 * 0.5,
					z: c.z + sz,
					w: mw2,
					h: mh1,
					d: dz,
				})
				cubes.push({
					x: c.x - mw1 * 0.5,
					y: c.y + mh2 * 0.5,
					z: c.z + sz,
					w: mw1,
					h: mh2,
					d: dz,
				})
				cubes.push({
					x: c.x + mw2 * 0.5,
					y: c.y + mh2 * 0.5,
					z: c.z + sz,
					w: mw2,
					h: mh2,
					d: dz,
				})
			}
		}

		p.noStroke()
		for (const c of cubes) {
			if (p.random(1) < 0.65) continue
			p.push()
			p.translate(c.x, c.y, c.z)
			p.fill(getRandomColor(p, colors))
			p.box(c.w, c.h, c.d)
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
		algorithmName: "sha",
	})
}

new p5(sketch)
