import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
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

	// The scene is heavy, so it is built on the next frame and flagged done afterwards
	p.draw = (): void => {
		render()
		p.noLoop()
		canvasElement().dataset.done = "true"
	}

	const canvasElement = (): HTMLCanvasElement =>
		(p.drawingContext as WebGL2RenderingContext).canvas as HTMLCanvasElement

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const generate = (): void => {
		canvasElement().dataset.done = "false"
		p.loop()
	}

	const render = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		// Drawn in a 960 x 960 space with the origin at the top-left, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit
		p.push()
		p.scale(unit)
		p.translate(-width / 2, -height / 2)

		let col = rcol()
		p.directionalLight(col, 1, 0, 0)
		col = rcol()
		p.directionalLight(col, -1, 0, 0)
		col = rcol()
		p.directionalLight(col, 0, -1, 0)

		p.noStroke()
		p.beginShape(p.QUADS)
		for (let i = 0; i < 1000; i++) {
			const xx = p.random(width)
			const yy = p.random(height)
			const zz = p.random(-height)
			let ww = p.random(300)
			let hh = p.random(300)
			let dd = p.random(90)
			let sca = 1
			if (p.random(1) < 0.5) sca = 0.5
			if (p.random(1) < 0.5) sca = 0.1
			ww *= sca
			hh *= sca
			dd *= sca
			boxes(
				xx,
				yy,
				zz,
				ww,
				hh,
				dd,
				p.floor(p.random(1, 10)),
				p.floor(p.random(1, 10)),
				p.floor(p.random(1, 10)),
			)
		}
		p.endShape()
		p.pop()
	}

	// A box split into cw x ch x cd cubes with gaps between them
	const boxes = (
		x: number,
		y: number,
		z: number,
		w: number,
		h: number,
		d: number,
		cw: number,
		ch: number,
		cd: number,
	): void => {
		const c1 = rcol()
		const c2 = rcol()
		const c3 = rcol()
		const ww = w / cw
		const hh = h / ch
		const dd = d / cd
		const bb = p.random(2, 5)
		for (let k = 0; k < cd; k++) {
			for (let j = 0; j < ch; j++) {
				for (let i = 0; i < cw; i++) {
					cube(
						x - w * 0.5 + ww * (i + 0.5),
						y - h * 0.5 + hh * (j + 0.5),
						z - d * 0.5 + dd * (k + 0.5),
						ww - bb,
						hh - bb,
						dd - bb,
						c1,
						c2,
						c3,
					)
				}
			}
		}
	}

	// Six quads, one color per pair of opposite faces
	const cube = (
		x: number,
		y: number,
		z: number,
		w: number,
		h: number,
		d: number,
		c1: p5.Color,
		c2: p5.Color,
		c3: p5.Color,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		const md = d * 0.5
		const x0 = x - mw
		const x1 = x + mw
		const y0 = y - mh
		const y1 = y + mh
		const z0 = z - md
		const z1 = z + md
		// Lit shapes need explicit normals
		face(c1, [0, 0, -1], [x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0])
		face(c1, [0, 0, 1], [x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1])
		face(c2, [-1, 0, 0], [x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0])
		face(c2, [1, 0, 0], [x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1])
		face(c3, [0, -1, 0], [x0, y0, z0, x0, y0, z1, x1, y0, z1, x1, y0, z0])
		face(c3, [0, 1, 0], [x0, y1, z0, x0, y1, z1, x1, y1, z1, x1, y1, z0])
	}

	const face = (
		c: p5.Color,
		n: [number, number, number],
		v: number[],
	): void => {
		p.fill(c)
		p.normal(n[0], n[1], n[2])
		for (let i = 0; i < 12; i += 3) p.vertex(v[i], v[i + 1], v[i + 2])
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "buiiin",
	})
}

new p5(sketch)
