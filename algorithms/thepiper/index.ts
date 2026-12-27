import p5 from "p5"
import {
	getCanvasDimensions,
	getRandomWord,
	inventWord,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import tapaUrl from "./tapa.jpg?url"

const WORD_COUNT = 10

// Quadtree tiles tinted from the colours of a cover image, invented words from the word
// generator scattered over them, small white arcs and grain
const sketch = (p: p5) => {
	let seed: number
	let tapa: p5.Image
	let generation = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		tapa = await p.loadImage(tapaUrl)
		tapa.loadPixels()
		// Playfair Display is not bundled; a system serif stands in
		p.textFont("Georgia")
		seed = p.floor(p.random(999999))
		void generate()
	}

	const tapaColor = (): p5.Color => {
		const x = p.floor(p.random(tapa.width))
		const y = p.floor(p.random(tapa.height))
		const d = tapa.pixelDensity()
		const i = 4 * (y * d * tapa.width * d + x * d)
		return p.color(tapa.pixels[i], tapa.pixels[i + 1], tapa.pixels[i + 2])
	}

	// Fetches the words first, then draws; a newer call drops an older one's words
	const generate = async (): Promise<void> => {
		const current = ++generation
		const canvas = p.drawingContext.canvas as HTMLCanvasElement
		canvas.dataset.done = "false"
		const fetched = await Promise.all(
			Array.from({ length: WORD_COUNT }, () => getRandomWord("en")),
		)
		if (current !== generation) return
		draw(fetched)
		canvas.dataset.done = "true"
	}

	const draw = (fetched: (string | null)[]): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const u = p.max(p.width, p.height) / 960

		const col1 = tapaColor()
		const col2 = tapaColor()
		p.background(p.lerpColor(col1, col2, p.random(1)))

		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.rotate(p.PI / 8)

		// Split a random quad into four, 800 times
		const quads: [number, number, number][] = []
		let ss = p.max(p.width, p.height) * 2
		quads.push([0, 0, ss])
		for (let i = 0; i < 800; i++) {
			const ind = p.floor(p.random(quads.length))
			const [qx, qy, qs] = quads[ind]
			const ns = qs * 0.5
			quads.push([qx - ns * 0.5, qy - ns * 0.5, ns])
			quads.push([qx - ns * 0.5, qy + ns * 0.5, ns])
			quads.push([qx + ns * 0.5, qy + ns * 0.5, ns])
			quads.push([qx + ns * 0.5, qy - ns * 0.5, ns])
			quads.splice(ind, 1)
		}

		p.rectMode(p.CENTER)
		p.noStroke()
		for (const [qx, qy, qs] of quads) {
			p.fill(p.lerpColor(col1, col2, p.random(1)))
			p.rect(qx, qy, qs, qs)
		}

		p.fill(250, 250)
		ss *= 0.5
		p.textAlign(p.CENTER, p.CENTER)
		for (let i = 0; i < WORD_COUNT; i++) {
			p.random(quads.length)
			// Integer division keeps the sizes to a few steps
			p.textSize(Math.trunc(320 / Math.trunc(p.random(p.random(1, 5), 6))) * u)
			const x = (ss / 8) * Math.trunc(p.random(-8, 8))
			const y = (ss / 8) * Math.trunc(p.random(-8, 8))
			p.text(fetched[i] ?? inventWord(p), x, y)
		}
		p.pop()

		p.noFill()
		const pelitos = p.floor(p.random(1000, 8000))
		for (let i = 0; i < pelitos; i++) {
			p.stroke(255, p.random(10, 250) * p.random(1) * p.random(1))
			const x = p.random(p.width)
			const y = p.random(p.height)
			const r = p.random(2, 10) * u
			const a1 = p.random(p.TWO_PI)
			const a2 =
				a1 + p.random(p.TWO_PI) * p.random(1) * p.random(1) * p.random(1)
			p.arc(x, y, r, r, a1, a2)
		}

		// Grain: shift every pixel by the same random amount on each channel
		p.loadPixels()
		const pixels = p.pixels
		for (let i = 0; i < pixels.length; i += 4) {
			const rnd = p.random(-4, 4)
			pixels[i] += rnd
			pixels[i + 1] += rnd
			pixels[i + 2] += rnd
		}
		p.updatePixels()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			void generate()
		},
		algorithmName: "thepiper",
	})
}

new p5(sketch)
