import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

// uiFuturist (2015): a sci-fi interface panel. A faint grid with corner marks, level
// sliders, flickering numeric readouts, light bars, a radar of rings, dots and ticks,
// point-cloud donuts, a line graph and a noise dot map, all added together, then
// blurred, scanlined and vignetted toward blue by a filter shader. The micro12 bitmap
// font becomes a system monospace.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let post: p5.Shader
	let ready = false
	const font = 'Menlo, Monaco, "Courier New", monospace'

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(9999999))
		ready = true
	}

	const color = (i: number): p5.Color => p.color(colors[i % colors.length])

	const withAlpha = (c: p5.Color, alpha: number): p5.Color => {
		const copy = p.color(c)
		copy.setAlpha(alpha)
		return copy
	}

	p.draw = (): void => {
		if (!ready) return
		const fc = p.frameCount
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		p.background("#121317")

		// The Processing sketch was 600 x 600: center it and fit it
		const unit = p.min(p.width, p.height) / 600
		p.push()
		p.translate((p.width - 600 * unit) / 2, (p.height - 600 * unit) / 2)
		p.scale(unit)

		p.strokeWeight(1)
		p.stroke(255, 10)
		p.blendMode(p.ADD)
		grid(50, 50, 500, 500, 50)
		p.stroke(255, 30)
		p.strokeWeight(2)
		corners(50, 50, 500, 500, 5)
		p.noStroke()
		p.fill(255, 120)
		gridBall(50, 50, 500, 500, 50, 1)

		for (let i = 0; i < 20; i++) {
			slide(
				50,
				50 + (3 + 5) * i,
				100,
				3,
				p.noise(i + fc * 0.0008) + p.noise(i + fc * 0.01) * 0.05,
				color(0),
			)
		}

		p.textFont(font)
		// micro12 is a narrow pixel font: a smaller monospace keeps its columns
		p.textSize(9)
		p.textAlign(p.LEFT, p.TOP)
		for (let j = 0; j < 2; j++) {
			for (let i = 0; i < 16; i++) {
				let v =
					p.random(0.9, 1) -
					i / 18 +
					p.noise(i * 35 + j * 84 + fc * 0.05) * 0.191
				p.floor(p.noise(i * 355 + fc * 0.005) * 9)
				if (j > 0) v /= 100
				const c = color(i === 0 ? 1 : 0)
				p.fill(
					withAlpha(c, p.random(200 - i * 5, 226) + p.noise(fc * 0.1) * 20),
				)
				p.text(formatFloat(v), 2 + 450 + j * 50, 2 + 200 + (i * 50) / 4)
			}
		}

		gridLights(200, 50, 8, 18, 35, 5, 2, 2)
		radar(300, 300, 600 * 0.48)
		donut(100, 300, 30, 45, 50, 16, color(0))
		donut(100, 400, 30, 45, 50, 16, color(0))
		donut(475, 475, 600 * 0.05, 600 * 0.1, 100, 16, color(1))
		graph(50, 450, 200, 100, 10)
		mapPoint(250, 450, 150, 100, 4, 1)
		p.pop()
		p.blendMode(p.BLEND)

		const density = p.pixelDensity()
		applyProcessingFilter(p, post, {
			iResolution: [p.width * density, p.height * density],
			iGlobalTime: p.millis() / 1000,
		})
	}

	// Java prints a float with the fewest digits that identify it
	const formatFloat = (v: number): string => {
		const f = Math.fround(v)
		for (let digits = 1; digits < 9; digits++) {
			const candidate = Number(f.toPrecision(digits))
			if (Math.fround(candidate) === f) return String(candidate)
		}
		return String(Number(f.toPrecision(9)))
	}

	const grid = (
		x: number,
		y: number,
		w0: number,
		h0: number,
		s: number,
	): void => {
		const w = w0 - (w0 % s)
		const h = h0 - (h0 % s)
		for (let i = x; i <= x + w; i += s) p.line(i, y, i, y + h)
		for (let i = y; i <= y + h; i += s) p.line(x, i, x + w, i)
	}

	const gridBall = (
		x: number,
		y: number,
		w: number,
		h: number,
		s: number,
		bs: number,
	): void => {
		for (let j = x; j <= x + w; j += s) {
			for (let i = y; i <= y + h; i += s) p.ellipse(i, j, bs, bs)
		}
	}

	const gridLights = (
		x: number,
		y: number,
		w: number,
		h: number,
		cw: number,
		ch: number,
		sw: number,
		sh: number,
	): void => {
		const fc = p.frameCount
		p.noStroke()
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				const xx = x + (w + sw) * i
				const yy = y + (h + sh) * j
				const a = p.max(2, p.noise(fc * 0.2 + xx + j) * 512 - 256)
				p.fill(withAlpha(color(0), a))
				p.rect(xx, yy, w, h)
				p.rect(xx, yy, w, h)
			}
		}
	}

	const graph = (
		x: number,
		y: number,
		w: number,
		h: number,
		v: number,
	): void => {
		const fc = p.frameCount
		p.stroke(255, 30)
		p.strokeWeight(1)
		const m = 3
		p.fill(13, 15, 12, 200)
		p.blendMode(p.BLEND)
		p.rect(x + m, y + m, w - m * 2, h - m * 2)
		p.blendMode(p.ADD)
		corners(x + m, y + m, w - m * 2, h - m * 2, 5)

		const dx = w / (v + 1)
		let ay = y + h / 2
		const vel = p.random(0.001, 0.1)
		for (let i = 0; i <= v; i++) {
			const ax = x + dx * (i - 0.5)
			const xx = x + dx * (i + 0.5)
			const yy = y + h / 2 + (p.noise(xx * 123 + fc * vel) - 0.5) * h
			if (i > 0) p.line(xx, yy, ax, ay)
			p.ellipse(xx, yy, 2, 2)
			ay = yy
		}
	}

	const mapPoint = (
		x: number,
		y: number,
		w: number,
		h: number,
		t: number,
		s: number,
	): void => {
		const fc = p.frameCount
		const cw = Math.trunc(w / (t + s))
		const ch = Math.trunc(h / (t + s))
		const dx = (w - (cw * t + (cw - 1) * s)) / 2
		const dy = (h - (ch * t + (ch - 1) * s)) / 2
		p.noStroke()
		const z = p.random(0.01, 0.05)
		const tx = fc * p.random(-0.03, 0.03)
		const ty = fc * p.random(-0.03, 0.03)
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				const xx = x + dx + i * (t + s) + t / 2
				const yy = y + dy + j * (t + s) + t / 2
				const a = p.max(2, p.noise(xx * z + tx, yy * z + ty) * 512 - 256)
				p.fill(withAlpha(color(0), a))
				p.ellipse(xx, yy, t, t)
				p.ellipse(xx, yy, t, t)
			}
		}
	}

	const corners = (
		x: number,
		y: number,
		w: number,
		h: number,
		s: number,
	): void => {
		p.line(x, y, x + s, y)
		p.line(x, y, x, y + s)
		p.line(x + w, y, x + w - s, y)
		p.line(x + w, y, x + w, y + s)
		p.line(x + w, y + h, x + w - s, y + h)
		p.line(x + w, y + h, x + w, y + h - s)
		p.line(x, y + h, x + s, y + h)
		p.line(x, y + h, x, y + h - s)
	}

	const slide = (
		x: number,
		y: number,
		w: number,
		h: number,
		l0: number,
		col: p5.Color,
	): void => {
		const l = p.constrain(l0, 0, 1)
		p.fill(withAlpha(col, 30))
		p.rect(x, y, w, h)
		p.fill(withAlpha(col, 220))
		p.rect(x, y, w * l, h)
	}

	const donut = (
		x: number,
		y: number,
		minSize: number,
		maxSize: number,
		c: number,
		sen: number,
		col: p5.Color,
	): void => {
		const fc = p.frameCount
		const points: [number, number][] = []
		const da = fc * p.random(-0.002, 0.002)
		for (let i = 0; i < c; i++) {
			const a = p.random(p.TWO_PI) + da
			const d = p.random(minSize, maxSize)
			points.push([x + p.cos(a) * d, y + p.sin(a) * d])
		}
		p.stroke(withAlpha(col, 20))
		p.strokeWeight(1)
		for (let j = 0; j < c - 1; j++) {
			for (let i = j + 1; i < c; i++) {
				if (
					p.dist(points[i][0], points[i][1], points[j][0], points[j][1]) < sen
				) {
					p.line(points[i][0], points[i][1], points[j][0], points[j][1])
				}
			}
		}
		p.noStroke()
		p.fill(withAlpha(col, 200))
		for (const [px, py] of points) p.ellipse(px, py, 2, 2)
	}

	const radar = (x: number, y: number, s: number): void => {
		const fc = p.frameCount
		const cc = p.floor(p.random(4, 20))
		for (let i = 0; i < cc; i++) {
			const rr = p.floor(p.random(4))
			let d = s * p.random(0.2, 1)
			d -= (p.noise(fc * 0.0014 + i * p.random(10)) * d) / 2
			if (rr === 0) {
				p.noFill()
				p.stroke(withAlpha(color(0), p.random(110, 220)))
				p.strokeWeight(p.min(p.max(1, d / 3), p.random(1, 8) * p.random(1)))
				p.ellipse(x, y, d, d)
			}
			if (rr === 2 && p.random(1) < 0.2) {
				if (d < 60) d += 60
				p.noStroke()
				p.fill(color(1))
				const c = p.floor(p.random(50, 90))
				const da = p.TWO_PI / c
				const amp = d * p.random(0.3)
				const det = p.random(0.3, 0.5)
				const a = fc * p.random(-0.005, 0.005)
				for (let j = 0; j < c; j++) {
					const aa = da * j + a
					const r = d / 2 - p.noise(j * det) * amp
					p.ellipse(x + p.cos(aa) * r, y + p.sin(aa) * r, 2, 2)
				}
			}
			if (rr === 3) {
				p.noFill()
				const c = p.floor(p.random(3, 40))
				p.stroke(color(c > 20 && p.random(1) < 0.2 ? 1 : 0))
				const da = p.TWO_PI / c
				const a = fc * p.random(-0.02, 0.02)
				p.random(0.2, 0.9)
				const amp = p.random(0.8, 0.95)
				p.strokeCap(p.SQUARE)
				p.strokeWeight(1)
				for (let j = 0; j < c; j++) {
					const aa = da * j + a
					const r = d / 2
					const xx = p.cos(aa)
					const yy = p.sin(aa)
					p.line(x + xx * r, y + yy * r, x + xx * r * amp, y + yy * r * amp)
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
		},
		algorithmName: "uifuturist",
	})
}

new p5(sketch)
