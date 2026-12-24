import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }
type Quad = { col: p5.Color; a0: number; pts: [number, number][] }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const coin = (): boolean => p.random(1) < 0.5
	// Second, independent draw for the else branch
	const coin2 = (): boolean => coin()

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const withAlpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	// Four vertices: the first two at full alpha, the last two transparent
	const drawQuad = (q: Quad): void => {
		p.beginShape(p.QUADS)
		q.pts.forEach(([x, y], i) => {
			p.fill(withAlpha(q.col, i < 2 ? q.a0 : 0))
			p.vertex(x, y)
		})
		p.endShape()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(240)
		p.push()
		// Top-left origin, y down
		p.translate(-p.width / 2, -p.height / 2)

		let rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		for (let i = 0; i < 1200; i++) {
			const ind = p.floor(p.random(rects.length * p.random(0.6, 1)))
			const r = rects[ind]
			const added: Rect[] = []
			if (coin()) {
				const mw = r.w * p.random(0.2, 0.8)
				const mh1 = r.h * p.random(0.2, 0.8)
				const mh2 = r.h * p.random(0.2, 0.8)
				if (p.random(1) < 0.8) added.push({ x: r.x, y: r.y, w: mw, h: mh1 })
				added.push({ x: r.x, y: r.y + mh1, w: mw, h: r.h - mh1 })
				if (p.random(1) < 0.8)
					added.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh2 })
				added.push({ x: r.x + mw, y: r.y + mh2, w: r.w - mw, h: r.h - mh2 })
			} else {
				const mh = r.h * p.random(0.2, 0.8)
				const mw1 = r.w * p.random(0.2, 0.8)
				const mw2 = r.w * p.random(0.2, 0.8)
				added.push({ x: r.x, y: r.y, w: mw1, h: mh })
				added.push({ x: r.x + mw1, y: r.y, w: r.w - mw1, h: mh })
				added.push({ x: r.x, y: r.y + mh, w: mw2, h: r.h - mh })
				added.push({ x: r.x + mw2, y: r.y + mh, w: r.w - mw2, h: r.h - mh })
			}
			rects = rects.concat(added)
			rects.splice(ind, 1)
		}

		p.noStroke()
		for (const r of rects) {
			if (p.random(1) > 0.8) continue
			p.random(-0.1, 0.1)
			p.random(2)

			p.fill(withAlpha(rcol(), 250))
			p.rect(r.x, r.y, r.w, r.h)

			let col = rcol()
			let pts: [number, number][]
			if (coin()) {
				if (coin()) {
					pts = [
						[r.x, r.y + r.h],
						[r.x, r.y],
						[r.x + r.w * 0.4, r.y],
						[r.x + r.w * 0.4, r.y + r.h],
					]
				} else {
					pts = [
						[r.x + r.w, r.y + r.h],
						[r.x + r.w, r.y],
						[r.x + r.w * 0.6, r.y],
						[r.x + r.w * 0.6, r.y + r.h],
					]
				}
			} else if (coin2()) {
				pts = [
					[r.x + r.w, r.y],
					[r.x, r.y],
					[r.x, r.y + r.h * 0.4],
					[r.x + r.w, r.y + r.h * 0.4],
				]
			} else {
				pts = [
					[r.x + r.w, r.y + r.h],
					[r.x, r.y + r.h],
					[r.x, r.y + r.h * 0.6],
					[r.x + r.w, r.y + r.h * 0.6],
				]
			}
			drawQuad({ col, a0: 200, pts })

			col = rcol()
			const amp = p.random(24)
			if (coin()) {
				if (coin()) {
					pts = [
						[r.x, r.y],
						[r.x, r.y + r.h],
						[r.x - r.w * amp, r.y + r.h],
						[r.x - r.w * amp, r.y],
					]
				} else {
					pts = [
						[r.x + r.w, r.y],
						[r.x + r.w, r.y + r.h],
						[r.x + r.w * (1 + amp), r.y + r.h],
						[r.x + r.w * (1 + amp), r.y],
					]
				}
			} else if (coin2()) {
				pts = [
					[r.x + r.w, r.y],
					[r.x, r.y],
					[r.x, r.y - r.h * amp],
					[r.x + r.w, r.y - r.h * amp],
				]
			} else {
				pts = [
					[r.x + r.w, r.y + r.h],
					[r.x, r.y + r.h],
					[r.x, r.y + r.h * (1 + amp)],
					[r.x + r.w, r.y + r.h * (1 + amp)],
				]
			}
			drawQuad({ col, a0: 200, pts })
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "griton",
	})
}

new p5(sketch)
