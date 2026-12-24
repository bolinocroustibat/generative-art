import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// Pulls points toward the center inside a disc, a lens-like bulge
	const def = (x: number, y: number): [number, number] => {
		const cx = SPACE * 0.5
		const cy = SPACE * 0.5
		let dis = p.dist(cx, cy, x, y)
		const maxDist = SPACE * 0.4
		if (dis < maxDist) {
			const ang = Math.atan2(y - cy, x - cx)
			dis = (dis / maxDist) ** 0.65 * maxDist
			return [cx + Math.cos(ang) * dis, cy + Math.sin(ang) * dis]
		}
		return [x, y]
	}

	const dvertex = (x: number, y: number): void => {
		const [dx, dy] = def(x, y)
		p.vertex(dx, dy)
	}

	const color = (index: number): string => colors[index % colors.length]

	const rrect = (
		x: number,
		y: number,
		w: number,
		h: number,
		cw: number,
		ch: number,
	): void => {
		const sw = w / cw
		const sh = h / ch
		p.noStroke()
		for (let j = 0; j <= ch; j++) {
			for (let i = 0; i <= cw; i++) {
				const xx = x - w * 0.5 + sw * i
				const yy = y - h * 0.5 + sh * j
				const even = (i + j) % 2 < 1
				const sw1 = (even ? sw * 1.5 : sw * 0.5) * 0.5
				const sh1 = (even ? sh * 0.5 : sh * 1.5) * 0.5
				const index = j % 2 === 0 ? (i % 2 === 0 ? 0 : 1) : i % 2 === 0 ? 1 : 2
				p.fill(color(index))
				p.beginShape()
				dvertex(xx - sw1, yy)
				dvertex(xx, yy - sh1)
				dvertex(xx + sw1, yy)
				dvertex(xx, yy + sh1)
				p.endShape(p.CLOSE)
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)

		const scale = Math.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * scale) / 2, (p.height - SPACE * scale) / 2)
		p.scale(scale)

		// Warped checkerboard
		let div = 32
		let ss = SPACE / div
		p.noStroke()
		for (let j = 0; j < div; j++) {
			for (let i = 0; i < div; i++) {
				p.fill(((i + j) % 2) * 255)
				const xx = i * ss
				const yy = j * ss
				p.beginShape()
				dvertex(xx, yy)
				dvertex(xx + ss * 0.5, yy)
				dvertex(xx + ss, yy)
				dvertex(xx + ss, yy + ss * 0.5)
				dvertex(xx + ss, yy + ss)
				dvertex(xx + ss * 0.5, yy + ss)
				dvertex(xx, yy + ss)
				dvertex(xx, yy + ss * 0.5)
				p.endShape(p.CLOSE)
			}
		}

		// Two harlequin columns of diamonds
		div = 8
		ss = SPACE / div
		rrect(SPACE * 0.25, SPACE * 0.5, ss * 2, ss * 6, 8, 24)
		rrect(SPACE * 0.75, SPACE * 0.5, ss * 2, ss * 6, 8, 24)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "el_arlequin_y_la_zebra",
	})
}

new p5(sketch)
