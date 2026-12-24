import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Wavy grids of translucent tiles added on black, seen through a narrow perspective.
// Drawn in a 960 x 960 space, scaled to the canvas.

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

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const withAlpha = (hex: string, alpha: number): p5.Color => {
		const c = p.color(hex)
		c.setAlpha(alpha)
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		p.background(0)
		p.blendMode(p.ADD)

		const k = p.min(p.width, p.height) / 960
		const W = p.width / k
		const H = p.height / k

		const fov = p.PI / 8
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 10, cameraZ * 10)
		p.camera(0, 0, cameraZ, 0, 0, 0, 0, 1, 0)

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(k)
		p.rotateX(p.random(-0.2, 0.2))
		p.rotateY(p.random(-0.2, 0.2))
		p.rotateZ(p.random(-0.4, 0.4))
		p.noStroke()

		for (let n = 0; n < 160; n++) {
			p.push()
			const ww = 20 / 2 ** p.floor(p.random(1, 7))
			const hh = 30 / 2 ** p.floor(p.random(1, 7))
			p.translate(p.random(W), p.random(H))
			const main = rcol()
			const vo = p.random(0.04)
			const amp = p.random(30, 50) * 0.6
			p.beginShape(p.TRIANGLES)
			for (let j = 0; j < 20; j++) {
				const alp = p.random(200, 240) * 0.6
				let col = p.random(1) < 0.5 ? main : rcol()
				if (p.random(1) < 0.5) col = rcol()
				p.fill(withAlpha(col, alp))
				const y0 = j * hh
				const y1 = y0 + hh
				for (let i = 0; i < 30; i++) {
					const x0 = i * ww
					const x1 = x0 + ww
					const z0 = p.cos(x0 * vo) * amp
					const z1 = p.cos(x1 * vo) * amp
					// Every tile is laid twice, so it adds up twice as bright
					for (let t = 0; t < 2; t++) {
						p.vertex(x0, y0, z0)
						p.vertex(x1, y0, z1)
						p.vertex(x1, y1, z1)
						p.vertex(x0, y0, z0)
						p.vertex(x1, y1, z1)
						p.vertex(x0, y1, z0)
					}
				}
			}
			p.endShape()
			p.pop()
		}
		p.pop()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "martol",
	})
}

new p5(sketch)
