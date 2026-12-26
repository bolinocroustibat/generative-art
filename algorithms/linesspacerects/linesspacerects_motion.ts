import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// How far each axis rocks back and forth, in radians
const SWING = 0.18

// Moving version of linesspacerects: the same branching lines of small squares, rocking slowly
// around three axes from the still's tilt. At time 0 the picture is the still's; it loops
// seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let lines: p5.Geometry | undefined
	const tilt: [number, number, number] = [0, 0, 0]
	const phases: [number, number, number] = [0, 0, 0]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		if (lines) p.freeGeometry(lines)
		lines = undefined
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// A fixed moment of time that sets the tilt
		const time = p.random(0.5, 3)
		// Drawn in a 960 x 960 space
		const unit = p.min(p.width, p.height) / 960
		const size = 30 * unit

		tilt[0] = time * p.random(-0.1, 0.1)
		tilt[1] = time * p.random(-0.1, 0.1)
		tilt[2] = time * p.random(-0.1, 0.1)

		// buildGeometry keeps no stroke colors: record one per vertex as the builder adds them
		const strokeColors: number[] = []
		const builder = (): p5.Geometry | undefined =>
			(
				p as unknown as {
					_renderer: { geometryBuilder?: { geometry: p5.Geometry } }
				}
			)._renderer.geometryBuilder?.geometry
		const paint = (col: p5.Color): void => {
			const count = builder()?.vertices.length ?? 0
			const rgba = [
				p.red(col) / 255,
				p.green(col) / 255,
				p.blue(col) / 255,
				p.alpha(col) / 255,
			]
			while (strokeColors.length < count * 4) strokeColors.push(...rgba)
		}

		const built = p.buildGeometry(() => {
			p.rectMode(p.CENTER)
			p.noFill()
			let ic = p.random(1)
			const dc = p.random(0.003)
			for (let c = 0; c < 4; c++) {
				for (let i = 0; i < 20; i++) {
					p.push()
					for (let j = 0; j < 10; j++) {
						const des = size * p.floor(p.random(1, 5)) ** 2
						let dx = p.floor(p.random(2)) * 2 - 1
						let dy = p.floor(p.random(2)) * 2 - 1
						let dz = p.floor(p.random(2)) * 2 - 1
						if (p.random(1) < 0.3333) {
							dy = 0
							dz = 0
						} else if (p.random(1) < 0.5) {
							dx = 0
							dz = 0
						} else {
							dx = 0
							dy = 0
						}

						p.rotateX(dx * p.HALF_PI)
						p.rotateY(dy * p.HALF_PI)
						p.rotateZ(dz * p.HALF_PI)

						ic += dc

						const rot = p.random(0.8)
						const step = 4 * unit
						for (let k = size * 0.5; k < des - size * 0.5; k += step) {
							const col = withAlpha(getColor(ic + (dc * k) / unit), 200)
							p.push()
							p.translate(k, 0, 0)
							p.rotateY(p.HALF_PI)
							p.rotateZ(j * rot)
							p.rect(0, 0, size * 0.1, size * 0.1)
							p.pop()
							paint(col)
						}
						const col = withAlpha(rcol(), 140)
						p.line(0, 0, 0, des, 0, 0)
						paint(col)
						p.translate(des, 0, 0)
					}
					p.pop()
				}
			}
		}) as p5.Geometry & { vertexStrokeColors: number[] }
		built.vertexStrokeColors = strokeColors
		lines = built

		// Motion only, drawn after every random call of the still
		for (let a = 0; a < 3; a++) phases[a] = p.random(p.TWO_PI)
	}

	p.draw = (): void => {
		if (!lines) return
		const loop = loopPhase(p)
		p.background(0)

		// Each swing is zero at time 0
		const swing = (a: number): number =>
			(Math.sin(loop + phases[a]) - Math.sin(phases[a])) * SWING

		p.push()
		// Rotates around the top-left corner, then moves to the center
		p.translate(-p.width / 2, -p.height / 2)
		p.rotateX(tilt[0] + swing(0))
		p.rotateY(tilt[1] + swing(1))
		p.rotateZ(tilt[2] + swing(2))
		p.translate(p.width / 2, p.height / 2, 0)
		p.noFill()
		// The lines carry their own colors; a translucent stroke turns on blending, which p5 does
		// not detect from the geometry's colors
		p.stroke(0, 200)
		p.model(lines)
		p.pop()
	}

	// Palette position from the fractional part of v, spread over the whole palette
	const getColor = (v: number): p5.Color =>
		getInterpolatedColor(p, colors, (Math.abs(v) % 1) * colors.length)

	const withAlpha = (col: p5.Color, alpha: number): p5.Color => {
		const c = p.color(p.red(col), p.green(col), p.blue(col))
		c.setAlpha(alpha)
		return c
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "linesspacerects/linesspacerects_motion",
	})
}

new p5(sketch)
