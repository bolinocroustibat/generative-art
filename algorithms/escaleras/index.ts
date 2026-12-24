import p5 from "p5"
import { BoxBatch, drawBoxes, type Rgba } from "../../helpers/boxRenderer.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	multiplyMat4,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// A cube of cells seen in perspective; one cell in ten holds a staircase of small boxes.
// Drawn in a 960 px wide space, scaled to the canvas.
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgba[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgba => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255, 1]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgba => colors[p.floor(p.random(colors.length))]

	// Default perspective camera: 60 degree field of view, eye at (h / 2) / tan(PI / 6)
	const perspectiveMatrix = (width: number, height: number): number[] => {
		const eyeZ = height / 2 / Math.tan(Math.PI / 6)
		const near = eyeZ / 10
		const far = eyeZ * 10
		const f = 1 / Math.tan(Math.PI / 6)
		const aspect = width / height
		// Y flipped: +Y points down the screen
		const projection = [
			f / aspect,
			0,
			0,
			0,
			0,
			-f,
			0,
			0,
			0,
			0,
			(far + near) / (near - far),
			-1,
			0,
			0,
			(2 * far * near) / (near - far),
			0,
		]
		const translate = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -eyeZ, 1]
		return multiplyMat4(projection, translate)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		const unit = p.min(p.width, p.height) / SPACE
		const width = p.width / unit
		const height = p.height / unit

		// lights(): ambient 128 and a directional 128 along -Z
		const batch = new BoxBatch({
			width,
			height,
			translateZ: 0,
			rotateX: 0,
			rotateY: 0,
			ambient: 128 / 255,
			diffuse: 128 / 255,
			lightDirection: [0, 0, -1],
		})
		batch.matrix = perspectiveMatrix(width, height)

		const cc = p.floor(p.random(20, 40))
		const ss = SPACE / cc
		const sub = 8
		const sss = ss / sub
		for (let k = 0; k < cc; k++) {
			for (let j = 0; j < cc; j++) {
				for (let i = 0; i < cc; i++) {
					if (p.random(1) < 0.9) continue
					const ox = ss * (i - cc * 0.5)
					const oy = ss * (j - cc * 0.5)
					const oz = ss * (k - cc * 0.5)
					const type = p.floor(p.random(3))
					const color = rcol()
					const invI = p.random(1) < 0.5
					const invJ = p.random(1) < 0.5
					const invK = p.random(1) < 0.5
					for (let kk = 0; kk < sub; kk++) {
						for (let jj = 0; jj < sub; jj++) {
							for (let ii = 0; ii < sub; ii++) {
								const iii = invI ? sub - 1 - ii : ii
								const jjj = invJ ? sub - 1 - jj : jj
								const kkk = invK ? sub - 1 - kk : kk
								if (type === 0 && iii !== jjj) continue
								if (type === 1 && jjj !== kkk) continue
								if (type === 2 && kkk !== iii) continue
								const s = sss * 0.94
								// Pushed straight in: the perspective matrix does not suit the
								// batch's orthographic visibility test
								batch.fills.push([
									ox + (iii + 0.5) * sss,
									oy + (jjj + 0.5) * sss,
									oz + (kkk + 0.5) * sss,
									s,
									s,
									s,
									...color,
								])
							}
						}
					}
				}
			}
		}

		drawBoxes(p, batch)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "escaleras",
	})
}

new p5(sketch)
