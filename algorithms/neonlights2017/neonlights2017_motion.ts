import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Step = {
	x: number
	y: number
	size: number
	rot: number
	wave: number
	freq: number
	// Whether freq + 0.5 and freq + 0.75 are below zero, where % gives a negative remainder
	low1: boolean
	low2: boolean
}

// Moving version of neonlights2017: the same tube of shrinking translucent rings or squares.
// Its colour bands slide towards the tip, one band length per loop, and the squares make a
// quarter turn. At time 0 it is the still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgb: [number, number, number][] = []
	let steps: Step[] = []
	let form = 0
	let slide = 1
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		rgb = colors.map((c) => {
			const color = p.color(c)
			return [p.red(color), p.green(color), p.blue(color)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	// The fractional part, with the sign of a % 1 for a value that started below zero
	const rest = (a: number, low: boolean): number =>
		a - Math.floor(a) - (low ? 1 : 0)

	// Morphs between sine, square, triangle and saw as wave goes from 0 to 4; shift moves
	// along freq, and a whole shift gives back the same value
	const waveShape = (step: Step, shift: number): number => {
		const freq = step.freq + shift
		const shape = Math.floor(step.wave % 4)
		const mix = step.wave % 1
		const sine = Math.sin(freq * p.TWO_PI) * 0.5 + 0.5
		const quad = Math.floor(rest(freq + 0.5, step.low1) * 2)
		const tri = Math.abs(1 - rest(freq + 0.75, step.low2) * 2)
		const saw = rest(freq + 0.5, step.low1)
		if (shape === 0) return p.lerp(sine, quad, mix)
		if (shape === 1) return p.lerp(quad, tri, mix)
		if (shape === 2) return p.lerp(tri, saw, mix)
		return p.lerp(saw, sine, mix)
	}

	const getColor = (value: number): string => {
		const n = rgb.length
		const v = Math.abs(value) % n
		const c1 = rgb[Math.floor(v % n)]
		const c2 = rgb[Math.floor((v + 1) % n)]
		const t = v % 1
		const r = Math.round(c1[0] + (c2[0] - c1[0]) * t)
		const g = Math.round(c1[1] + (c2[1] - c1[1]) * t)
		const b = Math.round(c1[2] + (c2[2] - c1[2]) * t)
		return `rgba(${r},${g},${b},${120 / 255})`
	}

	// Spends the random calls in the still's order and stores every ring
	const build = (): void => {
		p.randomSeed(seed)
		// Drawn in a 920 x 920 space
		const size = p.min(p.width, p.height)
		const unit = size / 920

		let x = p.width / 2
		let y = p.height / 2
		let s = p.random(size * 0.5, size)
		let dir = p.random(p.TWO_PI)
		let rot = p.random(p.TWO_PI)
		const vel = p.random(1.0) * p.random(0.2, 1) * unit
		const ms = p.random(0.986, 0.999)
		const mr = p.random(-0.02, 0.02)
		let wave = p.random(10)
		let freq = p.random(10)
		const mw = p.random(-0.1, 0.1) * p.random(1)
		const mf = p.random(-0.1, 0.1) * p.random(1.2) * p.random(1)
		const mdr = p.random(0.02)
		form = p.floor(p.random(2))
		// The bands slide towards the tip whichever way freq runs along the tube
		slide = mf < 0 ? 1 : -1

		steps = []
		while (s > 0.5 * unit) {
			x += p.cos(dir) * vel
			y += p.sin(dir) * vel
			s *= ms
			rot += mr
			dir += p.random(-mdr, mdr)
			wave += mw
			freq += mf
			const f = freq < 0 ? 1 - Math.abs(freq) : freq
			steps.push({
				x,
				y,
				size: s,
				rot,
				wave: Math.abs(wave),
				freq: f,
				low1: f + 0.5 < 0,
				low2: f + 0.75 < 0,
			})
		}
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		const shift = (slide * phase) / p.TWO_PI
		const turn = phase / 4
		const n = colors.length
		p.background(0)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		for (const step of steps) {
			ctx.fillStyle = getColor(waveShape(step, shift) * n + 4)
			if (form === 0) {
				const a = step.rot + turn
				const c = Math.cos(a)
				const s = Math.sin(a)
				ctx.setTransform(c, s, -s, c, step.x, step.y)
				ctx.fillRect(-step.size / 2, -step.size / 2, step.size, step.size)
			} else {
				ctx.beginPath()
				ctx.arc(step.x, step.y, step.size / 2, 0, p.TWO_PI)
				ctx.fill()
			}
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "neonlights2017/neonlights2017_motion",
	})
}

new p5(sketch)
