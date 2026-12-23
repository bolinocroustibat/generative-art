import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const fontUrl = new URL("./font.ttf", import.meta.url).href

type Point = { x: number; y: number }
type Square = { x: number; y: number; s: number }

// The original sets geomerative text at size 200
const FONT_SIZE = 200

const isPoint = (value: object): value is Point =>
	"x" in value &&
	"y" in value &&
	typeof value.x === "number" &&
	typeof value.y === "number"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let letters: Point[][] = []
	let back: p5.Color

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// Glyphs are sampled on a 2D canvas first: in WEBGL, p5 inserts a hidden text canvas
		// before the main one
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		const font = await p.loadFont(fontUrl)
		p.textSize(FONT_SIZE)
		letters = [..."AEIFGH"].map((letter) => {
			// All contours of the glyph in one list, like geomerative's getPoints()
			const points = font
				.textToPoints(letter, 0, 0, { sampleFactor: 0.12 })
				.filter(isPoint)
			const cx = points.reduce((sum, pt) => sum + pt.x, 0) / points.length
			const cy = points.reduce((sum, pt) => sum + pt.y, 0) / points.length
			return points.map((pt) => ({ x: pt.x - cx, y: pt.y - cy }))
		})
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		back = rcol()
		p.background(back)

		// Processing's default perspective, with the 960 px square stretched to the longer side
		const size = p.max(p.width, p.height)
		const eye = size / 2 / p.tan(p.PI / 6)
		p.perspective(
			2 * p.atan(p.height / 2 / eye),
			p.width / p.height,
			eye / 10,
			eye * 10,
		)
		p.camera(0, 0, eye, 0, 0, 0, 0, 1, 0)

		p.push()
		p.rotateX(p.random(-p.HALF_PI * 0.1, p.HALF_PI * 0.1))
		p.rotateY(p.random(-p.HALF_PI * 0.1, p.HALF_PI * 0.1))

		const squares: Square[] = [{ x: -size / 2, y: -size / 2, s: size }]
		const sub = p.floor(p.random(10, 130))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(squares.length * p.random(1)))
			const r = squares[ind]
			const sm = r.s * 0.5
			squares.push({ x: r.x, y: r.y, s: sm })
			squares.push({ x: r.x + sm, y: r.y, s: sm })
			squares.push({ x: r.x + sm, y: r.y + sm, s: sm })
			squares.push({ x: r.x, y: r.y + sm, s: sm })
			squares.splice(ind, 1)
		}

		p.noStroke()
		for (const r of squares) {
			const ms = r.s * 0.5
			// The original sets two fills that the letter overrides
			rcol()
			rcol()
			const letter = letters[p.floor(p.random(letters.length))]
			drawLetter(letter, r.x + ms, r.y + ms, r.s)
		}
		p.pop()
	}

	const drawLetter = (
		points: Point[],
		x: number,
		y: number,
		s: number,
	): void => {
		const sca = s / FONT_SIZE
		const distinct = new Set(colors.map((c) => c.toLowerCase())).size > 1
		// The base takes the background color, the top another palette color
		let c1 = rcol()
		while (!sameColor(c1, back)) c1 = rcol()
		let c2 = rcol()
		while (distinct && (sameColor(c1, c2) || sameColor(c2, back))) c2 = rcol()

		p.fill(c1)
		p.beginShape()
		for (const v of points) p.vertex(x + v.x * sca, y + v.y * sca, 0)
		p.endShape(p.CLOSE)

		p.beginShape(p.QUADS)
		for (let i = 0; i < points.length; i++) {
			const v1 = points[i]
			const v2 = points[(i + 1) % points.length]
			p.fill(c2)
			p.vertex(x + v1.x * sca, y + v1.y * sca, s)
			p.vertex(x + v2.x * sca, y + v2.y * sca, s)
			p.fill(c1)
			p.vertex(x + v2.x * sca, y + v2.y * sca, 0)
			p.vertex(x + v1.x * sca, y + v1.y * sca, 0)
		}
		p.endShape()

		p.fill(c2)
		p.beginShape()
		for (const v of points) p.vertex(x + v.x * sca, y + v.y * sca, s)
		p.endShape(p.CLOSE)
	}

	const sameColor = (a: p5.Color, b: p5.Color): boolean =>
		p.red(a) === p.red(b) &&
		p.green(a) === p.green(b) &&
		p.blue(a) === p.blue(b)

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lettercity",
	})
}

new p5(sketch)
