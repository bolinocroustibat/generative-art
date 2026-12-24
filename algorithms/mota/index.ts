import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import {
	drawBirds,
	drawTree,
	fadeBand,
	fadeFan,
	PointPacker,
} from "../../helpers/montaScape.ts"
import {
	mixRgb,
	paletteRgb,
	type Rgb,
	rgbaString,
	toRgb,
} from "../../helpers/rgbPalette.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960
const MOUNTAINS = 20
const FIRST = 8
// Tree colors, then the dark tones used for the haze once the trees are drawn
const TREES = ["#F7A102", "#3F81D0", "#EA215A", "#BF0226", "#153D9C"]
const SHADOWS = ["#380000", "#000065", "#4C0000", "#460000", "#00005E"]
// Fraction of the picture added back onto itself after each layer
const GLOW: Rgb = [18 * 1.2, 8 * 1.2, 14 * 1.2]

const sketch = (p: p5) => {
	let seed: number
	let main: Rgb[] = []
	let trees: Rgb[] = []
	let shadows: Rgb[] = []
	// Palette that the haze picks from: the main one, then the shadows
	let haze: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let copy: HTMLCanvasElement
	let mountain = MOUNTAINS
	let fogColor: Rgb = [0, 0, 0]
	let detH = 0
	let detCol = 0
	let detSiz = 0
	let detZon = 0
	let hpx = 0
	let hpy = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		main = toRgb(p, await getColorPalette())
		trees = toRgb(p, TREES)
		shadows = toRgb(p, SHADOWS)
		copy = document.createElement("canvas")
		seed = p.floor(p.random(999999))
		generate()
	}

	const pick = (palette: Rgb[]): Rgb =>
		palette[p.floor(p.random(palette.length))]

	const place = (): void => {
		const u = Math.max(p.width, p.height) / SIZE
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.scale(p.pixelDensity(), p.pixelDensity())
		ctx.translate((p.width - SIZE * u) / 2, (p.height - SIZE * u) / 2)
		ctx.scale(u, u)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		const back = pick(main)
		p.background(back[0], back[1], back[2])
		fogColor = paletteRgb(main, p.random(main.length), 1.2)
		detH = p.random(0.0012, 0.002) * 0.8
		detCol = p.random(0.001, 0.004) * 0.7
		detSiz = p.random(0.01)
		detZon = p.random(0.004, 0.008) * 0.7
		hpx = p.random(-0.2, 1.2) * SIZE
		hpy = p.random(-0.5, -0.2) * SIZE
		haze = main
		mountain = FIRST
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Adds a dim tinted copy of the whole picture onto itself
	const glow = (): void => {
		const { width, height } = ctx.canvas
		copy.width = width
		copy.height = height
		const c = copy.getContext("2d")
		if (!c) return
		c.drawImage(ctx.canvas, 0, 0)
		c.globalCompositeOperation = "multiply"
		c.fillStyle = rgbaString(GLOW)
		c.fillRect(0, 0, width, height)
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.globalCompositeOperation = "lighter"
		ctx.drawImage(copy, 0, 0)
		ctx.restore()
	}

	const layer = (i: number): void => {
		const amp = SIZE * 0.9
		const av = (i / MOUNTAINS) ** 4
		const v = ((i + 1) / MOUNTAINS) ** 4
		const y = v * amp
		const hh = (v - av) * amp * p.random(3, 6)

		ctx.globalCompositeOperation = "lighter"
		fadeBand(ctx, SIZE, 0, amp, mixRgb(pick(haze), fogColor, v * 0.8), 8, 0)
		ctx.globalCompositeOperation = "source-over"

		// Ridge: vertical strips from the crest to the bottom, colored along the ridge
		const osc = p.random(0.01) * p.random(1) * p.random(1)
		const colba = pick(main)
		const mixGrad = p.random(1)
		const strip: [number, number, Rgb][] = []
		const packer = new PointPacker(0.3)
		for (let j = 0; j <= SIZE; j += 2) {
			const grassCol = mixRgb(
				paletteRgb(main, 2 + i * 0.2 + j * osc, 1.2),
				colba,
				mixGrad,
			)
			let noi =
				simplexNoise(j * detH * p.lerp(2, 0.8, av), y * detH, seed * 0.001) *
					0.5 +
				0.5
			noi **= 1.4
			const yy = y - hh * noi
			if (p.random(1) < 0.2) strip.push([j, yy, grassCol])
			for (let l = 0; l < 20; l++) {
				const nx = j
				const vv = p.random(p.random(0.8, 1.4))
				const ny = p.lerp(yy, y, vv)
				let ns =
					hh *
					0.7 *
					p.lerp(0.3, 1, v) *
					p.lerp(0.003, 0.1, p.noise(nx * detSiz, ny * detSiz))
				ns *= p.lerp(0.5, 1, vv)
				ns *= p.random(1, 2)
				ns *=
					p.constrain(
						p.noise(nx * detZon, ny * detZon, i * 200 * detZon) * 16 - 7,
						0,
						1,
					) ** 8
				packer.tryAdd(nx, ny, ns)
			}
		}
		for (let k = 0; k + 1 < strip.length; k++) {
			const [x1, y1, c1] = strip[k]
			const [x2, y2, c2] = strip[k + 1]
			const g = ctx.createLinearGradient(x1, 0, x2, 0)
			g.addColorStop(0, rgbaString(c1, 250))
			g.addColorStop(1, rgbaString(c2, 250))
			ctx.fillStyle = g
			ctx.beginPath()
			ctx.moveTo(x1, y1)
			ctx.lineTo(x1, SIZE)
			ctx.lineTo(x2, SIZE)
			ctx.lineTo(x2, y2)
			ctx.fill()
		}

		const style = {
			crown: (val: number): [Rgb, number] => {
				const base = pick(trees)
				return [
					mixRgb(base, paletteRgb(trees, val, 1.2), 1 - p.random(0.05, 0.25)),
					180,
				]
			},
			speck: (): [Rgb, number] => [
				[255, 255, 255],
				p.random(255) * p.random(1),
			],
			spread: 0.98,
			light: (): Rgb => pick(trees),
		}
		for (const t of packer.sorted()) {
			const noi = p.noise(t.x * detCol * 0.6, t.y * detCol)
			let col = i + noi * trees.length * 3
			if (p.random(1) < 0.1) col = p.random(trees.length)
			const s = t.s * p.random(1, 2)
			drawTree(p, ctx, t.x, t.y, s * p.random(0.8, 1.2), s, col, style)
		}
		haze = shadows

		// Two beams of light from above the canvas
		ctx.globalCompositeOperation = "lighter"
		for (let l = 0; l < 2; l++) {
			const dd = SIZE * p.random(0.4, 2.4)
			const beam = p.random(100, 200) * p.random(0.4, 0.8) * p.random(1)
			const a1 = p.random(p.PI)
			const a2 = a1 + p.PI * p.random(0.04, 0.1) * p.random(1, 2)
			fadeFan(
				ctx,
				hpx,
				hpy,
				hpx + Math.cos(a1) * dd,
				hpy + Math.sin(a1) * dd,
				hpx + Math.cos(a2) * dd,
				hpy + Math.sin(a2) * dd,
				fogColor,
				beam,
			)
		}
		ctx.globalCompositeOperation = "source-over"
		glow()

		drawBirds(p, ctx, SIZE)

		// Faint haze rising from the bottom
		ctx.globalCompositeOperation = "lighter"
		const low = pick(haze)
		fadeBand(
			ctx,
			SIZE,
			0,
			SIZE,
			low,
			0,
			p.random(80, 120) * (1 - v * 0.5) * 0.1,
		)
		ctx.globalCompositeOperation = "source-over"
	}

	p.draw = (): void => {
		if (mountain >= MOUNTAINS) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		ctx.save()
		place()
		layer(mountain)
		ctx.restore()
		mountain++
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mota",
	})
}

new p5(sketch)
