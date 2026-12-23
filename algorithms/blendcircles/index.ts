import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import fontUrl from "./Chivo-Light.ttf?url"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960

// Java prints floats with the fewest digits that still identify the 32-bit value
const javaFloat = (value: number): string => {
	const target = Math.fround(value)
	for (let precision = 1; precision < 10; precision++) {
		const candidate = Number.parseFloat(target.toPrecision(precision))
		if (Math.fround(candidate) === target) {
			const text = String(candidate)
			return text.includes(".") || text.includes("e") ? text : `${text}.0`
		}
	}
	return String(target)
}

const sketch = (p: p5) => {
	let seed: number
	let font: p5.Font

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		font = await p.loadFont(fontUrl)
		p.textFont(font)
		seed = p.floor(p.random(999999))
		generate()
	}

	// The sketch's own colors: the channels 0, 80 and 255 in a random order
	const rcol = (): p5.Color => {
		const channels = p.shuffle([0, 80, 255])
		return p.color(channels[0], channels[1], channels[2])
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE

		// Faint diagonal hatching
		p.blendMode(p.BLEND)
		p.background(254)
		p.strokeWeight(2 * unit)
		p.stroke(252)
		for (let i = -4 * unit; i < p.width + p.height; i += 8 * unit) {
			p.line(-1, i, i, -1)
		}

		// Big overlapping discs, each labelled with its coordinates
		p.blendMode(p.DARKEST)
		for (let i = 0; i < 8; i++) {
			const ang = p.random(p.TWO_PI)
			const dis = p.random(DESIGN_SIZE * unit * 0.9)
			const x = p.width / 2 + p.cos(ang) * dis
			const y = p.height / 1.6 + p.sin(ang) * dis
			const s = 2 * 2 ** (7 + p.floor(p.random(5) * p.random(0, 1))) * unit
			const col = rcol()
			p.fill(col)
			p.noStroke()
			p.ellipse(x, y, s, s)

			if (s > 50 * unit) {
				p.stroke(col)
				p.strokeWeight(unit)
				p.noFill()
				p.line(x, y, x + s * 0.5, y - s * 0.5)
				p.fill(col)
				p.noStroke()
				p.textAlign(p.LEFT, p.BASELINE)
				p.textSize(s * 0.25)
				p.text(
					`${javaFloat(x / unit)}x${javaFloat(y / unit)}`,
					x + s * 0.5,
					y - s * 0.5,
				)
			}
		}

		// Sprinkle of small white arcs
		p.noFill()
		p.blendMode(p.ADD)
		p.strokeWeight(unit)
		for (let i = 0; i < 400; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(2, 16) * p.random(1) * unit
			const a1 = p.random(p.TWO_PI)
			const a2 = a1 + p.PI * p.random(0.8)
			p.stroke(255, p.random(255) * p.random(1) * p.random(1))
			p.arc(x, y, s, s, a1, a2)
		}
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "blendcircles",
	})
}

new p5(sketch)
