import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// texturasPencil (2015): two to four layers of short gray pencil strokes that follow
// a noise field, their weight set by their length, then clusters of small white
// rings with a dot where a slow noise peaks.
// Drawn over several frames; the counts follow the canvas area.
// The Processing sketch was 800 x 800 and drew in grays
const BASE = 800
// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

type Layer = {
	gray: number
	alpha: number
	det: number
	amp: number
	gro: number
	ig: boolean
	count: number
	noiseSeed: number
}

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let w = BASE
	let h = BASE
	let area = 1
	let layers: Layer[] = []
	let layer = 0
	let cursor = 0
	let ringCount = 0
	let ringDet = 0
	let ringNoiseSeed = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / BASE
		w = p.width / unit
		h = p.height / unit
		area = ((w + 100) * (h + 100)) / ((BASE + 100) * (BASE + 100))
		p.background(252)
		const c = p.floor(p.random(2, 5))
		layers = []
		for (let j = 0; j < c; j++) {
			const gray = p.random(80) * p.random(1)
			const alpha = p.random(180, 240)
			const det = p.random(0.05) * p.random(1)
			const amp = p.random(2, 100) - 100 * det
			const gro = p.random(2, 8)
			const ig = p.random(1) < 0.5
			const count = p.round(p.random(10000, 100000 * (c - j)) * area)
			layers.push({
				gray,
				alpha,
				det,
				amp,
				gro,
				ig,
				count,
				noiseSeed: p.floor(p.random(1000000)),
			})
		}
		ringDet = p.random(0.0005, 0.005)
		ringNoiseSeed = p.floor(p.random(1000000))
		ringCount = p.round((100000 * w * h) / (BASE * BASE))
		layer = 0
		cursor = 0
		if (layers.length > 0) p.noiseSeed(layers[0].noiseSeed)
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	const drawLayer = (l: Layer, deadline: number): void => {
		ctx.strokeStyle = `rgba(${l.gray}, ${l.gray}, ${l.gray}, ${l.alpha / 255})`
		ctx.lineCap = "round"
		while (cursor < l.count && performance.now() < deadline) {
			for (let end = Math.min(cursor + 500, l.count); cursor < end; cursor++) {
				const x = p.random(-50, w + 50)
				const y = p.random(-50, h + 50)
				const n = p.noise(x * l.det, y * l.det)
				const a = n * p.TWO_PI
				const d = n * l.amp
				// The canvas ignores zero and negative widths
				ctx.lineWidth = Math.max(Math.abs(l.gro / (l.ig ? d : l.amp - d)), 0.01)
				ctx.beginPath()
				ctx.moveTo(x, y)
				ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
				ctx.stroke()
			}
		}
	}

	const drawRings = (deadline: number): void => {
		ctx.fillStyle = "#ffffff"
		ctx.strokeStyle = "#000000"
		while (cursor < ringCount && performance.now() < deadline) {
			for (
				let end = Math.min(cursor + 500, ringCount);
				cursor < end;
				cursor++
			) {
				const x = p.random(w)
				const y = p.random(h)
				const n = (p.noise(x * ringDet, y * ringDet) - 0.5) * 2
				if (n < 0) continue
				const d = (n * 5) ** 1.4 * 3
				if (d < 2) continue
				ctx.lineWidth = d * 0.08
				ctx.beginPath()
				ctx.arc(x, y, d / 2, 0, p.TWO_PI)
				ctx.fill()
				ctx.stroke()
				ctx.beginPath()
				ctx.arc(x, y, d * 0.05, 0, p.TWO_PI)
				ctx.fill()
				ctx.stroke()
			}
		}
	}

	p.draw = (): void => {
		if (!ctx || layer > layers.length) return
		const deadline = performance.now() + FRAME_BUDGET
		p.push()
		p.scale(unit)
		while (layer < layers.length && performance.now() < deadline) {
			drawLayer(layers[layer], deadline)
			if (cursor >= layers[layer].count) {
				layer++
				cursor = 0
				p.noiseSeed(
					layer < layers.length ? layers[layer].noiseSeed : ringNoiseSeed,
				)
			}
		}
		if (layer === layers.length && performance.now() < deadline) {
			drawRings(deadline)
			if (cursor >= ringCount) layer++
		}
		p.pop()
		if (layer > layers.length) {
			p.noLoop()
			ctx.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "texturaspencil",
	})
}

new p5(sketch)
