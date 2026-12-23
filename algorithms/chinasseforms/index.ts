import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import fontUrl from "./Zilap.ttf?url"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960
const LETTERS = "abcdefghijklmnopqrtsuvwxyz"

type Quad = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let font: p5.Font

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		p.rectMode(p.CENTER)
		font = await p.loadFont(fontUrl)
		p.textFont(font)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const withAlpha = (color: p5.Color, alpha: number): p5.Color => {
		const c = p.color(color)
		c.setAlpha(alpha)
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		p.blendMode(p.BLEND)
		p.background("#111011")

		// Random grid subdivisions of the canvas
		const quads: Quad[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		const c = p.floor(p.random(3, 200))
		const maxSub = p.floor(p.random(1, p.random(6, 20)))
		for (let k = 0; k < c; k++) {
			const ind = p.floor(p.random(quads.length))
			const q = quads[ind]
			if (p.min(q.w, q.h) < 8 * unit) continue
			const sw = p.floor(p.random(2, maxSub))
			const sh = p.floor(p.random(2, maxSub))
			const dw = q.w / sw
			const dh = q.h / sh
			for (let j = 0; j < sh; j++) {
				for (let i = 0; i < sw; i++) {
					quads.push({ x: q.x + dw * i, y: q.y + dh * j, w: dw, h: dh })
				}
			}
			quads.splice(ind, 1)
		}

		p.noStroke()
		const ss = 4 * unit
		for (const q of quads) {
			if (p.random(1) < 0.6) {
				// Solid tile filled with a row of glyphs
				const col = rcol()
				const alp = p.random(100, 256)
				p.fill(withAlpha(col, alp))
				p.rect(q.x + q.w / 2, q.y + q.h / 2, q.w - ss, q.h - ss)
				if (p.random(1) < 0.8) {
					let sw = 1
					let sh = 1
					if (q.w > q.h) sw = p.floor(q.w / q.h)
					else sh = p.floor(q.h / q.w)
					const dw = q.w / sw
					const dh = q.h / sh
					const s = p.min(dw, dh) * 0.8
					for (let j = 0; j < sh; j++) {
						for (let i = 0; i < sw; i++) {
							if (p.random(1) < 0.8) {
								p.blendMode(p.ADD)
								p.fill(withAlpha(col, alp * 0.6))
							} else {
								p.blendMode(p.BLEND)
								p.fill(0, alp * 0.4)
							}
							icon(q.x + dw * (i + 0.5), q.y + dh * (j + 0.5), s)
						}
					}
					p.blendMode(p.BLEND)
				}
			} else {
				// Faint tile covered with a grid of dots or squares
				p.blendMode(p.ADD)
				let sw = 1
				let sh = 1
				if (q.w > q.h) sw = p.floor(q.w / q.h)
				else sh = p.floor(q.h / q.w)
				const sub = p.floor(p.random(1, 5))
				sw *= sub
				sh *= sub
				const dw = q.w / sw
				const dh = q.h / sh
				const form = p.floor(p.random(2))
				const bor = p.min(q.w, q.h) * p.random(0.1)
				const col = rcol()
				const alp = p.random(50, 256)
				p.fill(withAlpha(col, p.random(40)))
				p.rect(q.x + q.w / 2, q.y + q.h / 2, q.w - bor / 2, q.h - bor / 2)
				p.fill(withAlpha(col, alp))
				const s = p.min(dw, dh) - bor
				const nois = p.random(1) < 0.6
				// Noise detail was per Processing pixel
				const det = p.random(0.1) / unit
				for (let j = 0; j < sh; j++) {
					for (let i = 0; i < sw; i++) {
						const x = q.x + dw * (i + 0.5)
						const y = q.y + dh * (j + 0.5)
						if (nois) p.fill(withAlpha(col, alp * p.noise(x * det, y * det)))
						if (form === 0) p.ellipse(x, y, s, s)
						else p.rect(x, y, dw - bor, dh - bor)
					}
				}
				p.blendMode(p.BLEND)
			}
		}
	}

	const icon = (x: number, y: number, size: number): void => {
		let s = size
		const f = p.floor(p.random(5))
		if (f === 0) {
			p.ellipse(x, y, s, s)
		} else if (f === 1) {
			s *= 0.7
			p.push()
			p.translate(x, y)
			p.rotate(p.PI / 4)
			p.rect(0, 0, s, s)
			p.pop()
		} else if (f === 2) {
			s *= 0.71
			const a = p.PI / 4
			const sub = p.floor(p.random(2, 4))
			const ms = s / sub
			const g = ms * p.random(0.3, 0.5)
			const b = ms * p.random(0.1)
			const prob = p.random(1)
			for (let i = 2; i <= sub; i++) {
				const ss = ms * i
				if (p.random(1) < prob) marc(x, y, ss, b, g, a)
				if (p.random(1) < prob) marc(x, y, ss, b, g, a + p.HALF_PI)
				if (p.random(1) < prob) marc(x, y, ss, b, g, a + p.PI)
				if (p.random(1) < prob) marc(x, y, ss, b, g, a + p.PI * 1.5)
			}
		} else if (f === 3) {
			let a = 0
			if (p.random(1) < 0.5) a += p.PI / 4
			else s *= 0.71
			cross(x, y, s, p.random(0.02, 0.2), a)
		} else {
			p.textAlign(p.CENTER, p.TOP)
			const letter = LETTERS.charAt(p.floor(p.random(LETTERS.length)))
			p.textSize(s)
			p.text(letter, x, y - (p.textAscent() - p.textDescent()) * 0.75)
		}
	}

	// One side of a square frame, as a trapezoid
	const marc = (
		x: number,
		y: number,
		s: number,
		b: number,
		g: number,
		a: number,
	): void => {
		const r = s * 0.5
		p.push()
		p.translate(x, y)
		p.rotate(a)
		p.beginShape()
		p.vertex(r, r - b)
		p.vertex(r, -r + b)
		p.vertex(r - g, -r + g + b)
		p.vertex(r - g, r - g - b)
		p.endShape(p.CLOSE)
		p.pop()
	}

	const cross = (
		x: number,
		y: number,
		size: number,
		g: number,
		a: number,
	): void => {
		const s = size * 0.5
		const da = p.TWO_PI / 4
		const dd = s * g
		const diag = p.dist(dd, 0, 0, dd)
		p.beginShape()
		for (let i = 0; i < 4; i++) {
			const aa = a + da * i
			const xx = x + p.cos(aa) * s
			const yy = y + p.sin(aa) * s
			const dx = p.cos(aa + p.HALF_PI) * dd
			const dy = p.sin(aa + p.HALF_PI) * dd
			p.vertex(xx - dx, yy - dy)
			p.vertex(xx + dx, yy + dy)
			p.vertex(x + p.cos(aa + da / 2) * diag, y + p.sin(aa + da / 2) * diag)
		}
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "chinasseforms",
	})
}

new p5(sketch)
