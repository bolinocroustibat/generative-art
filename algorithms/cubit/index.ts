import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let strokeRGB: [number, number, number] = [255, 0, 0]

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const setColor = (r: number, g: number, b: number): void => {
		strokeRGB = [r, g, b]
	}

	const setNormal = (): void => {
		p.stroke(strokeRGB[0], strokeRGB[1], strokeRGB[2], 250)
	}

	const setBold = (): void => {
		p.stroke(strokeRGB[0], strokeRGB[1], strokeRGB[2], 90)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const k = p.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)

		const cc = 20
		const ss = SPACE / cc
		p.noFill()
		for (let i = 0; i < 50; i++) {
			const x = p.floor(p.random(2, cc - 2)) * ss + ss * 0.5
			const y = p.floor(p.random(2, cc - 2)) * ss + ss * 0.5
			const dx = p.random(1) < 0.5 ? -ss : ss
			const dy = p.random(1) < 0.5 ? -ss : ss
			const face = p.floor(p.random(6))

			if (p.random(3) < 2) {
				if (p.random(1) < 0.5) setColor(255, 0, 0)
				else setColor(255, 255, 0)
			} else {
				setColor(0, 0, 255)
			}

			let sss = ss
			if (p.random(8) < 1) {
				sss = p.random(1) < 0.5 ? ss * 0.5 : ss * 0.25
			}
			p.strokeWeight(1.4)
			box(x, y, sss, dx, dy, face)
		}
		p.pop()
	}

	const edge = (
		normal: boolean,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
	): void => {
		if (normal) setNormal()
		else setBold()
		p.line(x1, y1, x2, y2)
	}

	// A wireframe cube in oblique projection; the edges of the chosen face are brighter
	const box = (
		x: number,
		y: number,
		ms: number,
		dx: number,
		dy: number,
		f: number,
	): void => {
		edge(f === 0 || f === 2, x - ms, y - ms, x + ms, y - ms)
		edge(f === 0 || f === 3, x - ms, y + ms, x + ms, y + ms)
		edge(f === 0 || f === 4, x - ms, y - ms, x - ms, y + ms)
		edge(f === 0 || f === 5, x + ms, y + ms, x + ms, y - ms)

		edge(f === 2 || f === 5, x + ms + dx, y - ms + dy, x + ms, y - ms)
		edge(f === 3 || f === 5, x + ms + dx, y + ms + dy, x + ms, y + ms)
		edge(f === 3 || f === 4, x - ms + dx, y + ms + dy, x - ms, y + ms)
		edge(f === 2 || f === 4, x - ms + dx, y - ms + dy, x - ms, y - ms)

		edge(f === 1 || f === 2, x - ms + dx, y - ms + dy, x + ms + dx, y - ms + dy)
		edge(f === 1 || f === 3, x - ms + dx, y + ms + dy, x + ms + dx, y + ms + dy)
		edge(f === 1 || f === 4, x - ms + dx, y - ms + dy, x - ms + dx, y + ms + dy)
		edge(f === 1 || f === 5, x + ms + dx, y + ms + dy, x + ms + dx, y - ms + dy)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cubit",
	})
}

new p5(sketch)
