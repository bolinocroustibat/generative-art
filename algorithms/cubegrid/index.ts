import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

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
		p.background(0)

		const fov = p.PI / p.random(1.1, 1.3)
		const cameraZ = p.height / 2.0 / p.tan(fov / 2.0)
		p.perspective(fov, p.width / p.height, cameraZ / 100.0, cameraZ * 100.0)
		// Processing draws strokes at a constant screen width
		p.linePerspective(false)

		p.push()
		p.rotateX(p.random(p.TWO_PI))
		p.rotateY(p.random(p.TWO_PI))
		p.rotateZ(p.random(p.TWO_PI))

		// The original was 960 x 960: sizes follow the height, which drives the camera
		const size = p.height * p.random(2, 10)
		p.translate(
			size * p.random(-0.2, 0.2),
			size * p.random(-0.2, 0.2),
			size * p.random(-0.2, 0.2),
		)
		// Processing's default stroke: black, 1 px
		p.stroke(0)
		p.strokeWeight(1)
		boxes(size)
		p.pop()
	}

	// The six walls of a cube of side s
	const boxes = (s: number): void => {
		const ms = s * 0.5
		p.push()
		p.translate(0, 0, -ms)
		plane(s)
		p.translate(0, 0, s)
		plane(s)
		p.pop()
		p.push()
		p.rotateX(p.HALF_PI)
		p.translate(0, 0, -ms)
		plane(s)
		p.translate(0, 0, s)
		plane(s)
		p.pop()
		p.push()
		p.rotateY(p.HALF_PI)
		p.translate(0, 0, -ms)
		plane(s)
		p.translate(0, 0, s)
		plane(s)
		p.pop()
	}

	// A square split in halves at random, each piece filled with a palette color
	const plane = (s: number): void => {
		const rects: Rect[] = [{ x: 0, y: 0, w: s, h: s }]

		const sub = p.floor(p.random(10, 20000))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			const dw = r.w * 0.25
			const dh = r.h * 0.25
			if (p.random(1) < 0.5) {
				rects.push({ x: r.x - dw, y: r.y, w: mw, h: r.h })
				rects.push({ x: r.x + dw, y: r.y, w: mw, h: r.h })
			} else {
				rects.push({ x: r.x, y: r.y - dh, w: r.w, h: mh })
				rects.push({ x: r.x, y: r.y + dh, w: r.w, h: mh })
			}
			rects.splice(ind, 1)
		}

		p.beginShape(p.QUADS)
		for (const r of rects) {
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			p.fill(getRandomColor(p, colors))
			p.vertex(r.x - mw, r.y - mh)
			p.vertex(r.x + mw, r.y - mh)
			p.vertex(r.x + mw, r.y + mh)
			p.vertex(r.x - mw, r.y + mh)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cubegrid",
	})
}

new p5(sketch)
