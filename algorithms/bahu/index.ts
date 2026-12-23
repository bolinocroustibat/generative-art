import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import fontUrl from "./Chivo-Light.otf?url"

// The Processing sketch was 960 x 960
const REF = 960

// Java's float to String: about seven significant digits
const javaFloat = (v: number): string => String(Number(v.toPrecision(7)))

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let font: p5.Font

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		font = await p.loadFont(fontUrl)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const poly = (
		x: number,
		y: number,
		d: number,
		seg: number,
		a: number,
	): void => {
		const r = d * 0.5
		const da = p.TWO_PI / seg
		p.beginShape()
		for (let i = 0; i < seg; i++) {
			const ang = a + da * i
			p.vertex(x + p.cos(ang) * r, y + p.sin(ang) * r)
		}
		p.endShape(p.CLOSE)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width, p.height) / REF
		const W = p.width / unit
		const H = p.height / unit

		p.background("#303030")
		p.push()
		p.scale(unit)

		const sep = p.random(8, 24)
		const dh = (sep * p.sqrt(3)) / 2
		const cw = p.floor(W / sep) + 2
		const ch = p.floor(H / dh) + 2

		let cc = p.floor(p.random(1, p.random(1, 1000)))
		p.noStroke()
		const segs = [3, 4, 6]
		for (let i = 0; i < cc; i++) {
			const ix = p.floor(p.random(cw))
			const iy = p.floor(p.random(ch))
			const xx = (ix + (iy % 2) * 0.5) * sep
			const yy = iy * dh
			const ss = sep * (p.floor(p.random(1, 8)) * 2)
			p.noStroke()
			p.fill(getRandomColor(p, colors))
			const seg = segs[p.floor(p.random(segs.length))]
			let a = (p.TWO_PI / 6) * p.floor(p.random(6))
			if (seg === 4) a = p.PI * 0.25
			poly(xx, yy, ss, seg, a)
		}
		p.strokeWeight(1)

		cc = p.floor(p.random(200))
		for (let i = 0; i < cc; i++) {
			const ix = p.floor(p.random(cw))
			const iy = p.floor(p.random(ch))
			let xx = (ix + (iy % 2) * 0.5) * sep
			let yy = iy * dh
			// The original draws a size here that it never uses
			p.random(1, 5)

			let ax = xx
			let ay = yy
			const rep = p.floor(p.random(2, 100))

			const col = getRandomColor(p, colors)
			for (let j = 0; j < rep; j++) {
				const ang = (p.TWO_PI / 6) * p.floor(p.random(6))
				xx += p.cos(ang) * sep
				yy += p.sin(ang) * sep
				p.strokeWeight(4)
				p.stroke(col)
				p.line(ax, ay, xx, yy)
				p.noStroke()
				p.fill(col)
				p.ellipse(xx, yy, sep * 0.5, sep * 0.5)
				ax = xx
				ay = yy
			}
		}

		p.textFont(font)
		p.textAlign(p.LEFT, p.BASELINE)
		cc = p.floor(p.random(20))
		for (let i = 0; i < cc; i++) {
			p.textSize(dh * 1.4 * p.floor(p.random(1, 4)))
			const ix = p.floor(p.random(cw))
			const iy = p.floor(p.random(ch))
			const xx = (ix + (iy % 2) * 0.5) * sep
			const yy = iy * dh
			p.fill(getRandomColor(p, colors))
			p.text(javaFloat(p.random(1)), xx, yy)
		}

		p.stroke(8, 180)
		p.strokeWeight(1)
		p.fill(6, 180)
		for (let j = 0; j < ch; j++) {
			const yy = j * dh
			for (let i = 0; i < cw; i++) {
				const xx = (i + (j % 2) * 0.5) * sep
				p.ellipse(xx, yy, 4, 4)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "bahu",
	})
}

new p5(sketch)
