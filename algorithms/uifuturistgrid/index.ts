import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import fragSource from "./frag.frag?raw"

// The Processing sketch was 640 x 640; the layout keeps its units and fills the canvas
const DESIGN_SIZE = 640

type Form = { x: number; y: number; w: number; h: number }

// A futuristic dashboard: a grid of square panels, each a radar, a point donut, a line graph,
// a noise dot map, a light grid or a list of sliders, in two colors over a dark tint, through a
// blur, scanline and vignette pass. The palette is drawn in HSB on every generate, like the
// original.
const sketch = (p: p5) => {
	let seed = 0
	let gridSize = 80
	let forms: Form[] = []
	let back: p5.Color
	let colors: p5.Color[] = []
	let shader: p5.Shader
	// Design size of the canvas
	let dw = DESIGN_SIZE
	let dh = DESIGN_SIZE
	let frame = 0

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		back = p.color("#121317")
		colors = [p.color("#4ECBFA"), p.color("#ED892B")]
		shader = createProcessingFilter(p, fragSource)
		generate()
	}

	const alpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), p.constrain(a, 0, 255))

	const generate = (): void => {
		seed = p.floor(p.random(9999999))
		p.randomSeed(seed)
		const tams = [40, 80]
		gridSize = tams[p.floor(p.random(tams.length))]
		newForms()
		randomColors()
	}

	const randomColors = (): void => {
		p.push()
		p.colorMode(p.HSB, 256, 256, 256)
		const c = p.random(256)
		const com = [-0.333, 0.333, 0.5, -0.5, 0.5]
		const c2 =
			(((c + 256 * com[p.floor(p.random(com.length))]) % 256) + 256) % 256
		back = p.color(c, p.random(256), p.random(16))
		colors[0] = p.color(c2, p.random(120, 256), p.random(100, 256))
		colors[1] = p.color(c, p.random(160, 256), p.random(100, 256))
		p.pop()
	}

	const newForms = (): void => {
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		dw = p.width / unit
		dh = p.height / unit
		const t = gridSize
		const gx = gridSize / 2
		const gy = gridSize / 2
		const cw = p.floor((dw - gridSize) / t)
		const ch = p.floor((dh - gridSize) / t)
		forms = []
		const used: boolean[][] = Array.from({ length: cw }, () =>
			new Array<boolean>(ch).fill(false),
		)
		let emptys = cw * ch
		// Square panels, as in the original (its grid was square)
		const maxSide = p.min(cw, ch)
		while (emptys > 0) {
			const w = p.floor(p.random(1, maxSide))
			const h = w
			const x = p.floor(p.random(cw - w + 1))
			const y = p.floor(p.random(ch - h + 1))
			let free = true
			for (let j = 0; j < h && free; j++) {
				for (let i = 0; i < w; i++) {
					if (used[x + i][y + j]) {
						free = false
						break
					}
				}
			}
			if (free) {
				for (let j = 0; j < h; j++) {
					for (let i = 0; i < w; i++) used[x + i][y + j] = true
				}
				forms.push({ x: gx + x * t, y: gy + y * t, w: w * t, h: h * t })
				emptys -= w * h
			}
		}
	}

	p.draw = (): void => {
		frame++
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		p.randomSeed(seed)
		p.noiseSeed(seed)

		p.blendMode(p.BLEND)
		p.background(back)
		p.push()
		p.scale(unit)
		const gw = gridSize * p.floor((dw - gridSize) / gridSize)
		const gh = gridSize * p.floor((dh - gridSize) / gridSize)
		const gx = gridSize / 2
		const gy = gridSize / 2
		p.strokeWeight(1)
		p.stroke(255, 6)
		p.blendMode(p.ADD)
		grid(gx, gy, gw, gh, gridSize / 2)
		p.stroke(255, 20)
		p.strokeWeight(2)
		corners(gx, gy, gw, gh, 5)
		p.noStroke()
		p.fill(255, 40)
		gridBall(gx, gy, gw, gh, gridSize, 1)

		for (const f of forms) {
			const t = p.floor(p.random(6))
			if (t === 0) radar(f.x + f.w / 2, f.y + f.h / 2, f.w)
			if (t === 1) {
				donut(
					f.x + f.w / 2,
					f.y + f.h / 2,
					f.w * p.random(0.2, 0.3),
					f.w * p.random(0.3, 0.45),
					p.floor(f.w * p.random(0.2, p.random(1, 2))),
					f.w * p.random(0.2) * p.random(0.2, 1),
					colors[p.floor(p.random(2))],
				)
			}
			if (t === 2) graph(f.x, f.y, f.w, f.h, 10)
			if (t === 3) {
				mapPoint(
					f.x,
					f.y,
					f.w,
					f.h,
					f.w * p.random(0.01, 0.16),
					f.w * p.random(0.08) * p.random(1),
				)
			}
			if (t === 4) {
				gridLights(
					f.x,
					f.y,
					f.w,
					f.h,
					p.floor(p.random(f.w * 0.03, f.w * 0.2)),
					p.floor(p.random(f.h * 0.03, f.h * 0.2)),
				)
			}
			if (t === 5) {
				listSlider(f.x, f.y, f.w, f.h, p.floor(p.random(4, p.max(5, f.w / 3))))
			}
		}
		p.pop()

		p.blendMode(p.BLEND)
		applyProcessingFilter(p, shader, {
			iResolution: [p.width, p.height],
			iGlobalTime: p.millis() / 1000,
		})
	}

	const grid = (
		x: number,
		y: number,
		w: number,
		h: number,
		s: number,
	): void => {
		const ww = w - (w % s)
		const hh = h - (h % s)
		for (let i = x; i <= x + ww; i += s) p.line(i, y, i, y + hh)
		for (let i = y; i <= y + hh; i += s) p.line(x, i, x + ww, i)
	}

	// The original swaps the axes (it only ever drew on a square)
	const gridBall = (
		x: number,
		y: number,
		w: number,
		h: number,
		s: number,
		bs: number,
	): void => {
		for (let j = y; j <= y + h; j += s) {
			for (let i = x; i <= x + w; i += s) {
				p.ellipse(i, j, bs, bs)
			}
		}
	}

	const gridLights = (
		x: number,
		y: number,
		w: number,
		h: number,
		tw: number,
		th: number,
	): void => {
		const sw = p.max(2, p.floor(tw * p.random(0.05, 0.3)))
		const sh = p.max(2, p.floor(th * p.random(0.05, 0.3)))
		const cw = p.floor(w / (tw + sw))
		const ch = p.floor(h / (th + sh))
		const dx = (w - (cw * tw + (cw - 1) * sw)) / 2
		const dy = (h - (ch * th + (ch - 1) * sh)) / 2
		p.noStroke()
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				const xx = dx + x + (tw + sw) * i
				const yy = dy + y + (th + sh) * j
				const a = p.max(2, p.noise(frame * 0.2 + xx + j) * 512 - 256)
				p.fill(alpha(colors[0], a))
				p.rect(xx, yy, tw, th)
				p.rect(xx, yy, tw, th)
			}
		}
	}

	const listSlider = (
		x: number,
		y: number,
		w: number,
		_h: number,
		c: number,
	): void => {
		let th = p.floor(w / c)
		const s = p.floor(p.max(1, th * p.random(0.1, 0.2)))
		th -= s
		for (let i = 0; i < c; i++) {
			const yy = y + (w / c) * i
			slide(
				x,
				yy,
				w,
				th,
				p.noise(i + frame * 0.0008) + p.noise(i + frame * 0.01) * 0.05,
				colors[0],
			)
		}
	}

	const graph = (
		x: number,
		y: number,
		w0: number,
		h0: number,
		v: number,
	): void => {
		p.stroke(255, 30)
		p.strokeWeight(1)
		const m = 3
		const w = w0 - m * 2
		const h = h0 - m * 2
		p.fill(13, 15, 12, 200)
		p.blendMode(p.BLEND)
		p.rect(x + m, y + m, w, h)
		p.blendMode(p.ADD)
		corners(x + m, y + m, w, h, 5)
		let bs = 2
		if (w / v <= 4) bs = (w / v) * 0.1
		const dx = w / (v + 1)
		let ay = y + h / 2
		const vel = p.random(0.001, 0.1)
		for (let i = 0; i <= v; i++) {
			const ax = x + m + dx * (i - 0.5)
			const xx = x + m + dx * (i + 0.5)
			const yy = y + h / 2 + (p.noise(xx * 123 + frame * vel) - 0.5) * h
			if (i > 0) p.line(xx, yy, ax, ay)
			p.ellipse(xx, yy, bs, bs)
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
		const cw = p.floor(w / (t + s))
		const ch = p.floor(h / (t + s))
		const dx = (w - (cw * t + (cw - 1) * s)) / 2
		const dy = (h - (ch * t + (ch - 1) * s)) / 2
		p.noStroke()
		const z = p.random(0.01, 0.05)
		const tx = frame * p.random(-0.03, 0.03)
		const ty = frame * p.random(-0.03, 0.03)
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				const xx = x + dx + i * (t + s) + t / 2
				const yy = y + dy + j * (t + s) + t / 2
				const v = p.noise(xx * z + tx, yy * z + ty)
				p.fill(alpha(colors[0], p.max(2, v * 512 - 256)))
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
		l: number,
		col: p5.Color,
	): void => {
		p.noStroke()
		const ll = p.constrain(l, 0, 1)
		p.fill(alpha(col, 30))
		p.rect(x, y, w, h)
		p.fill(alpha(col, 220))
		p.rect(x, y, w * ll, h)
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
		const pts: [number, number][] = []
		const da = frame * p.random(-0.002, 0.002)
		for (let i = 0; i < c; i++) {
			const a = p.random(p.TWO_PI) + da
			const d = p.random(minSize, maxSize)
			pts.push([x + p.cos(a) * d, y + p.sin(a) * d])
		}
		p.stroke(alpha(col, 20))
		p.strokeWeight(1)
		for (let j = 0; j < c - 1; j++) {
			for (let i = j + 1; i < c; i++) {
				if (p.dist(pts[i][0], pts[i][1], pts[j][0], pts[j][1]) < sen) {
					p.line(pts[i][0], pts[i][1], pts[j][0], pts[j][1])
				}
			}
		}
		p.noStroke()
		p.fill(alpha(col, 200))
		for (const [px, py] of pts) p.ellipse(px, py, 2, 2)
	}

	const radar = (x: number, y: number, s: number): void => {
		const cc = p.floor(p.random(4, 20))
		for (let i = 0; i < cc; i++) {
			const rr = p.floor(p.random(4))
			let d = s * p.random(0.2, 1)
			d -= (p.noise(frame * 0.0014 + i * p.random(10)) * d) / 3
			if (rr === 0) {
				p.noFill()
				p.stroke(alpha(colors[0], p.random(110, 220)))
				p.strokeWeight(p.min(p.max(1, d / 3), p.random(1, 8) * p.random(1)))
				p.ellipse(x, y, d, d)
			}
			if (rr === 2 && p.random(1) < 0.2) {
				if (d < s * 0.3) d += s * 0.3
				p.noStroke()
				p.fill(colors[1])
				const c = p.floor(p.random(50, 90))
				const da = p.TWO_PI / c
				const amp = d * p.random(0.3)
				const det = p.random(0.3, 0.5)
				const a = frame * p.random(-0.005, 0.005)
				for (let j = 0; j < c; j++) {
					const aa = da * j + a
					const r = d / 2 - p.noise(j * det) * amp
					p.ellipse(x + p.cos(aa) * r, y + p.sin(aa) * r, 2, 2)
				}
			}
			if (rr === 3) {
				p.noFill()
				const c = p.floor(p.random(3, 40))
				p.stroke(colors[c > 20 && p.random(1) < 0.2 ? 1 : 0])
				const da = p.TWO_PI / c
				const a = frame * p.random(-0.02, 0.02)
				p.random(0.2, 0.9)
				const amp = p.random(0.8, 0.95)
				// Stays square for the rest of the run, as in the original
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
		generateFn: generate,
		algorithmName: "uifuturistgrid",
	})
}

new p5(sketch)
