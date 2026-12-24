import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

// The Processing sketch was 960 x 520 px
const BASE_HEIGHT = 520

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let post: p5.Shader | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for the post filter and for arc2()'s per-vertex alpha
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(2)
		post = createProcessingFilter(p, postSource)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
	}

	// The original redraws the same seeded grid every frame and animates it with time
	p.draw = (): void => {
		if (colors.length === 0 || !post) return
		generate()
		applyProcessingFilter(p, post)
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const generate = (): void => {
		const time = p.millis() * 0.001
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const unit = p.height / BASE_HEIGHT
		const W = p.width / unit

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)
		p.background(10)
		// Flat 2D drawing: later shapes always cover earlier ones, as in Processing's P2D
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		const cc = p.floor(p.random(100) * p.random(1))
		const ss = W / cc
		const amp = p.random(p.random(0.8, 1), 1)
		p.noStroke()
		const ds = p.random(10000)
		const ts = p.random(0.01) * p.random(1)
		const da = p.random(10000)
		const ta = p.random(0.01) * p.random(1)
		const dw = p.random(10000)
		const tw = p.random(0.01) * p.random(1)
		const dh = p.random(10000)
		const th = p.random(0.01) * p.random(1)
		const angTime = time * p.random(1) * p.random(1)
		p.noiseDetail(2)
		p.rectMode(p.CENTER)
		// With cc = 0 the cell size is infinite and the original draws nothing past the background
		const visible = Number.isFinite(ss)
		for (let j = 0; j < cc + 1; j++) {
			for (let i = 0; i < cc + 1; i++) {
				const xx = (i + 0.5) * ss
				const yy = (j + 0.5) * ss
				const ww = ss * (0.1 + p.noise(dw + xx * tw, dw + yy * tw)) ** 0.5 * 4
				const hh = ss * (0.1 + p.noise(dh + xx * th, dh + yy * th)) ** 0.5 * 4
				const ang = p.noise(da + xx * ta, da + yy * ta, angTime) * p.TAU * 4
				const n =
					1 - p.noise(ds + xx * ts, ds + yy * ts, time * p.random(1)) ** 2
				const col = p.lerpColor(rcol(), p.color(255), 0.2)
				if (!visible) continue
				p.push()
				p.stroke(0)
				p.translate(xx, yy)
				p.rotate(ang)
				p.fill(col)
				p.rect(0, 0, ww * amp * n, hh * amp * n)
				p.pop()
			}
		}

		for (let i = 0; i < cc * 3; i++) {
			let xx = p.random(W + ss)
			let yy = p.random(W + ss)
			xx -= xx % ss
			yy -= yy % ss

			rcol()
			const s3 = ss * (1 + p.cos(time * p.random(0.1)))
			const col = rcol()
			const alp1 = p.cos(time * p.random(0.1)) * 128 + 128
			ring(xx, yy, ss, s3, col, alp1)
			// arc2() leaves the fill fully transparent, so this circle is only an outline
			p.stroke(0)
			p.noFill()
			p.ellipse(xx, yy, ss, ss)
			const s2 = ss * p.noise(p.random(10) * time)
			p.fill(rcol())
			p.ellipse(xx, yy, s2, s2)
		}
		p.pop()
	}

	// arc2() over a full turn: a ring from diameter s1 at alpha alp1 to diameter s2 at alpha 0
	const ring = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		alp1: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = p.max(2, p.floor(p.max(r1, r2) * p.PI))
		const da = p.TAU / cc
		const inner = p.color(p.red(col), p.green(col), p.blue(col), alp1)
		const outer = p.color(p.red(col), p.green(col), p.blue(col), 0)
		p.noStroke()
		p.beginShape(p.QUADS)
		for (let i = 0; i < cc; i++) {
			const ang = da * i
			p.fill(inner)
			p.vertex(x + p.cos(ang) * r1, y + p.sin(ang) * r1)
			p.vertex(x + p.cos(ang + da) * r1, y + p.sin(ang + da) * r1)
			p.fill(outer)
			p.vertex(x + p.cos(ang + da) * r2, y + p.sin(ang + da) * r2)
			p.vertex(x + p.cos(ang) * r2, y + p.sin(ang) * r2)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
		},
		algorithmName: "griiiids",
	})
}

new p5(sketch)
