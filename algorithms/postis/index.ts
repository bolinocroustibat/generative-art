import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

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

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())

		const fov = p.PI / p.random(1.1, 2)
		const cameraZ = p.height / 2.0 / p.tan(fov / 2.0)
		p.perspective(fov, p.width / p.height, cameraZ / 10.0, cameraZ * 10.0)

		// The original is 960 px tall; the perspective scales with the height
		const unit = p.height / 960

		p.noStroke()
		for (let k = 0; k < 10; k++) {
			const maxRot = p.random(0.2)
			p.push()
			p.translate(
				p.random(-1000, 1000) * unit,
				p.random(-1000, 1000) * unit,
				p.random(200) * unit,
			)
			p.rotateX(p.random(-maxRot, maxRot))
			p.rotateY(p.random(-maxRot, maxRot))
			p.rotateZ(p.random(-maxRot, maxRot))

			const cc = p.floor(p.random(8, 45))
			const size = 1800 * unit
			const sub = size / cc
			for (let j = 0; j < cc; j++) {
				for (let i = 0; i < cc; i++) {
					const xx = (i + 0.5 - cc * 0.5) * sub
					const yy = (j + 0.5 - cc * 0.5) * sub
					const mw = sub * 0.5 * p.random(0.8, 1)
					const mh = sub * 0.5 * p.random(0.8, 1)
					const col = rcol()
					const corners: [number, number][] = [
						[-1, -1],
						[1, -1],
						[1, 1],
						[-1, 1],
					]
					p.beginShape()
					for (const [sx, sy] of corners) {
						p.fill(p.lerpColor(col, rcol(), p.random(p.random(1))))
						const vx = xx + sx * mw * p.random(0.6, 1)
						const vy = yy + sy * mh * p.random(0.6, 1)
						p.vertex(vx, vy)
					}
					p.endShape(p.CLOSE)
				}
			}
			p.pop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "postis",
	})
}

new p5(sketch)
