import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

// The original draws only in white on near black, so it uses no palette
const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D
	let post: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(10)

		const cc = p.floor(p.max(8, p.random(220) * p.random(1)))
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)
		const span = p.max(p.width, p.height)

		// Soft white glows
		for (let i = 0; i < 20; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = span * p.random(0.6)
			const alpha = p.random(10)
			const r = s * 0.5
			if (r <= 0) continue
			const gradient = ctx.createRadialGradient(x, y, 0, x, y, r)
			gradient.addColorStop(0, white(alpha))
			gradient.addColorStop(1, white(0))
			ctx.fillStyle = gradient
			ctx.beginPath()
			ctx.arc(x, y, r, 0, p.TAU)
			ctx.fill()
		}

		// Dot grid
		const s = ss * p.random(0.05)
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cc; i++) {
				const xx = ss * i
				const yy = ss * j
				disc(xx, yy, ss, white(2), null)
				disc(xx, yy, s, white(80), null)
			}
		}

		// Random walks along the grid
		ctx.lineWidth = 1
		ctx.strokeStyle = white(10)
		for (let i = 0; i < 10; i++) {
			let xx = p.random(p.width + ss)
			let yy = p.random(p.height + ss)
			xx -= xx % ss
			yy -= yy % ss
			const rep = p.floor(p.random(1000))
			for (let j = 0; j < rep; j++) {
				const dx = Math.trunc(p.random(-2, 2)) * ss
				const dy = Math.trunc(p.random(-2, 2)) * ss
				ctx.beginPath()
				ctx.moveTo(xx, yy)
				ctx.lineTo(xx + dx, yy + dy)
				ctx.stroke()
				xx += dx
				yy += dy
			}
		}

		// Large faint circles centered on grid nodes
		for (let i = 0; i < 10; i++) {
			let xx = p.random(p.width + ss)
			let yy = p.random(p.height + ss)
			const si = p.floor(p.random(1, cc * 0.3)) * ss * 2
			xx -= xx % ss
			yy -= yy % ss
			disc(xx, yy, si, white(3), white(6))
		}

		// Patches of dots whose brightness follows noise
		const des = p.random(1000)
		const det = p.random(0.1)
		for (let i = 0; i < 100; i++) {
			let xx = p.random(p.width + ss)
			let yy = p.random(p.height + ss)
			p.random(1, cc * 0.3)
			xx -= xx % ss
			yy -= yy % ss

			const cw = p.floor(p.random(1, cc * 0.25))
			const ch = p.floor(p.random(1, cc * 0.25))

			for (let jj = 0; jj < ch; jj++) {
				for (let ii = 0; ii < cw; ii++) {
					const x = xx + ii * ss
					const y = yy + jj * ss
					disc(
						x,
						y,
						s,
						white(p.noise(des + x * det, des + y * det) * 10),
						white(6),
					)
				}
			}
		}

		// Slanted planes fading in from one vertical edge
		const ccc = p.floor(p.random(cc * 0.9))
		for (let i = 0; i < ccc; i++) {
			let xx = p.random(p.width + ss)
			let yy = p.random(p.height + ss)
			xx -= xx % ss
			yy -= yy % ss
			let w = p.floor(p.random(1, cc * p.random(0.3))) * ss
			const h = p.floor(p.random(1, cc * p.random(0.3))) * ss
			if (p.random(1) < 0.8) w = h
			const dd = w * 0.5 * Math.trunc(p.random(-2, -2))
			if (p.random(1) < 0.5) w *= -1

			ctx.beginPath()
			ctx.moveTo(xx, yy + h)
			ctx.lineTo(xx, yy)
			ctx.lineTo(xx + w, yy + dd)
			ctx.lineTo(xx + w, yy + h + dd)
			ctx.closePath()
			if (w !== 0) {
				const gradient = ctx.createLinearGradient(xx, 0, xx + w, 0)
				gradient.addColorStop(0, white(0))
				gradient.addColorStop(1, white(100))
				ctx.fillStyle = gradient
				ctx.fill()
			}
			ctx.strokeStyle = white(6)
			ctx.stroke()
		}

		applyProcessingFilter(p, post)
	}

	const disc = (
		x: number,
		y: number,
		d: number,
		fill: string,
		stroke: string | null,
	): void => {
		ctx.beginPath()
		ctx.arc(x, y, Math.max(d * 0.5, 0), 0, p.TAU)
		ctx.fillStyle = fill
		ctx.fill()
		if (stroke) {
			ctx.strokeStyle = stroke
			ctx.stroke()
		}
	}

	const white = (alpha: number): string => {
		return `rgba(255,255,255,${alpha / 255})`
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "isogrid",
	})
}

new p5(sketch)
