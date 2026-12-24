import p5 from "p5"
import { GradLines, stepFor } from "../../helpers/gradd.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Three clusters of thirty wide spirals, each made of thousands of faint
// quarter arcs, drawn on white in a 960-unit space with a perspective camera

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let lines: GradLines
	let work: Generator<void> | null = null
	const xs = new Float64Array(8192)
	const ys = new Float64Array(8192)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		lines = new GradLines(p, "normal")
		seed = p.floor(p.random(999999))
		generate()
	}

	// Progress flag read by the headless check
	const setDone = (value: string): void => {
		const { canvas } = p.drawingContext as WebGLRenderingContext
		if (canvas instanceof HTMLCanvasElement) canvas.dataset.done = value
	}

	p.draw = (): void => {
		if (!work) return
		const done = stepFor(work, 40)
		lines.flush()
		if (done) {
			work = null
			setDone("true")
		}
	}

	const arc2 = (
		s: number,
		a1: number,
		a2: number,
		col: p5.Color,
		alp: number,
		weight: number,
	): void => {
		const r = s * 0.5
		const lo = Math.min(a1, a2)
		const hi = Math.max(a1, a2)
		const res = Math.min(Math.trunc((hi - lo) * r * Math.PI * 0.1), xs.length)
		for (let i = 0; i < res; i++) {
			const v = i / (res - 1)
			const a = lo + (hi - lo) * v
			const mod = 1 - Math.sin(v * Math.PI) * 0.2 + Math.cos(a * res) * 0.001
			xs[i] = Math.cos(a) * r * mod
			ys[i] = Math.sin(a) * r * mod
		}
		lines.line(
			xs,
			ys,
			res,
			p.red(col),
			p.green(col),
			p.blue(col),
			alp,
			alp,
			weight,
		)
	}

	function* paint(): Generator<void> {
		const W = 960
		for (let kk = 0; kk < 3; kk++) {
			lines.push()
			lines.translate(
				lines.width * 0.5 + W * p.random(-1, 1) - W * 0.5,
				lines.height * 0.5 + W * p.random(-1, 1) - W * 0.5,
			)

			for (let k = 0; k < 30; k++) {
				const c1 = p.color(getRandomColor(p, colors))
				const c2 = p.color(getRandomColor(p, colors))

				const amp = p.random(1, p.random(2.5, 3.5))
				const rot = amp * p.TAU
				const sub = p.int(p.random(4000, 8000) * 0.8 * amp)

				const r1 = W * p.random(0.4, 0.6) * 0.5
				const r2 = W * p.random(0.7, 0.9) * 0.6
				const pwrR = p.random(0.5, 1.5)

				const s1 = W * p.random(0.2, 0.3) * 0.4
				const s2 = W * p.random(0.6, 0.9) * 0.4
				const pwrS = p.random(0.5, 1.5)

				const da = rot / sub
				const oscAmp = p.random(20) * p.random(1)
				for (let i = 0; i < sub; i++) {
					const v = i / sub
					const r = (r1 + (r2 - r1) * v) ** pwrR
					const a = da * i
					const s = (s1 + (s2 - s1) * v) ** pwrS
					const col = p.lerpColor(c1, c2, v)
					const alp = 24 * Math.sin(Math.PI * v)
					const weight = 1.2 * Math.sin(Math.PI * v) ** 1.2

					const det = 0.002 * v
					const b = v * p.TAU
					let a1 =
						p.noise(
							100 + Math.cos(b) * det * r,
							Math.sin(b) * det * r,
							k * 10,
						) *
						p.TAU *
						10
					let a2 =
						p.noise(
							Math.cos(b) * det * r,
							100 + Math.sin(b) * det * r,
							k * 10,
						) *
						p.TAU *
						10
					a1 %= p.HALF_PI
					a2 %= p.HALF_PI

					const osc =
						1 +
						Math.sin(v ** 2.4 * p.TAU * oscAmp) * 0.24 +
						Math.sin(a * 6) * 0.2
					let xx = Math.cos(a) * r * osc
					let yy = Math.sin(a) * r * osc
					xx += Math.cos(xx * 2.01) * 2
					yy += Math.sin(yy * 2.01) * 2
					lines.push()
					lines.translate(xx, yy)
					arc2(s, a1, a2, col, alp, weight)
					lines.pop()
					if (i % 200 === 0) yield
				}
			}
			lines.pop()
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		setDone("false")
		p.background(254)
		lines.reset()
		lines.perspective(p.PI / p.random(2.4, 3))
		work = paint()
		p.loop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gradd2020",
	})
}

new p5(sketch)
