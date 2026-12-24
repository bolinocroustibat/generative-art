import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// circulosdentrocirculos2 (2014): a hundred concentric decorated rings, each one of
// five kinds (ticks, beads, polygons, zigzag triangles, target dots), stacked in
// random order around the center
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(rcol())
		// The Processing sketch was 600 x 600: the rings reach its diagonal,
		// so scale them to reach this canvas's diagonal
		const diagonal = p.dist(0, 0, 600, 600)
		const unit = p.dist(0, 0, p.width, p.height) / diagonal
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.scale(unit)
		for (let i = 0; i < 100; i++) {
			const t = p.floor(p.random(10) + 1) * 10
			const dim = p.random(2, diagonal)
			const ang = p.random(p.TWO_PI)
			const r = p.floor(p.random(5)) + 1
			const c1 = rcol()
			const c2 = rcol()
			switch (r) {
				case 1:
					circulo1(
						dim,
						t,
						ang,
						p.floor(p.random(3, 72)),
						p.floor(p.random(8)),
						c1,
						c2,
					)
					break
				case 2:
					circulo2(dim, t, ang, p.floor(p.random(72)), c1, c2)
					break
				case 3:
					circulo3(
						dim,
						t,
						ang,
						p.floor(p.random(8)),
						p.random(p.TWO_PI),
						p.floor(p.random(3, 8)),
						c1,
						c2,
					)
					break
				case 4:
					circulo4(dim, t, ang, p.floor(p.random(8, 65)), c1, c2)
					break
				default:
					circulo5(
						dim,
						t,
						ang,
						p.floor(p.random(10)),
						p.floor(p.random(80)),
						c1,
						c2,
					)
			}
		}
		p.pop()
	}

	const circulo1 = (
		dim0: number,
		anc0: number,
		ang: number,
		count: number,
		count2: number,
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		const anc = anc0 / 2
		const dim = dim0 - anc
		p.strokeWeight(anc)
		p.stroke(c2)
		p.noFill()
		p.ellipse(0, 0, dim, dim)
		const da = p.TWO_PI / count
		p.strokeWeight(1)
		p.stroke(c1)
		for (let i = 1; i < count2; i++) {
			const dd = ((anc * 2) / count2) * i
			p.ellipse(0, 0, dim - anc + dd, dim - anc + dd)
		}
		for (let i = 0; i < count; i++) {
			const xx = (p.cos(ang + da * i) * dim) / 2
			const yy = (p.sin(ang + da * i) * dim) / 2
			const dx = (p.cos(ang + da * i) * anc) / 2
			const dy = (p.sin(ang + da * i) * anc) / 2
			p.line(xx + dx, yy + dy, xx - dx, yy - dy)
		}
	}

	const circulo2 = (
		dim0: number,
		anc0: number,
		ang: number,
		count: number,
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		const anc = anc0 / 2
		const dim = dim0 - anc
		p.strokeWeight(anc)
		p.stroke(c1)
		p.noFill()
		p.ellipse(0, 0, dim, dim)
		const da = p.TWO_PI / count
		p.noStroke()
		p.fill(c2)
		for (let i = 0; i < count; i++) {
			p.ellipse(
				(p.cos(ang + da * i) * dim) / 2,
				(p.sin(ang + da * i) * dim) / 2,
				anc,
				anc,
			)
		}
	}

	const circulo3 = (
		dim0: number,
		anc0: number,
		ang: number,
		count: number,
		ang2: number,
		count2: number,
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		const anc = anc0 / 2
		const dim = dim0 - anc
		const tam = anc * 0.6
		p.strokeWeight(anc)
		p.stroke(c2)
		p.noFill()
		p.ellipse(0, 0, dim, dim)
		const da = p.TWO_PI / count
		p.noStroke()
		p.fill(c1)
		for (let i = 0; i < count; i++) {
			figura(
				(p.cos(ang + da * i) * dim) / 2,
				(p.sin(ang + da * i) * dim) / 2,
				tam,
				ang2 + da * i,
				count2,
			)
		}
	}

	const circulo4 = (
		dim0: number,
		anc0: number,
		ang: number,
		count: number,
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		const anc = anc0 / 2
		const dim = dim0 - anc
		p.strokeWeight(anc / 2)
		p.stroke(c1)
		p.noFill()
		p.ellipse(0, 0, dim + anc / 2, dim + anc / 2)
		p.stroke(c2)
		p.ellipse(0, 0, dim - anc / 2, dim - anc / 2)
		const da = (p.TWO_PI / count) * 2
		const da2 = da / 2
		const outer = dim / 2 + anc / 2
		const inner = dim / 2 - anc / 2
		p.noStroke()
		for (let i = 0; i < count; i++) {
			const x1 = p.cos(ang + da * i) * outer
			const y1 = p.sin(ang + da * i) * outer
			const x2 = p.cos(ang + da * (i + 1)) * outer
			const y2 = p.sin(ang + da * (i + 1)) * outer
			const x3 = p.cos(ang + da * i + da2) * inner
			const y3 = p.sin(ang + da * i + da2) * inner
			const x4 = p.cos(ang + da * (i + 1) + da2) * inner
			const y4 = p.sin(ang + da * (i + 1) + da2) * inner
			p.fill(c1)
			p.triangle(x1, y1, x2, y2, x3, y3)
			p.fill(c2)
			p.triangle(x2, y2, x3, y3, x4, y4)
		}
	}

	const circulo5 = (
		dim0: number,
		anc0: number,
		ang: number,
		count: number,
		tam: number,
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		const anc = anc0 / 2
		const dim = dim0 - anc
		p.strokeWeight(anc)
		p.stroke(c1)
		p.noFill()
		p.ellipse(0, 0, dim - anc / 2, dim - anc / 2)
		const da = p.TWO_PI / count
		p.noStroke()
		for (let i = 0; i < count; i++) {
			const xx = (p.cos(ang + da * i) * dim) / 2
			const yy = (p.sin(ang + da * i) * dim) / 2
			for (let t = tam; t > 0; t -= 5) {
				p.fill(t % 10 === 0 ? c1 : c2)
				p.ellipse(xx, yy, t, t)
			}
		}
	}

	const figura = (
		x: number,
		y: number,
		dim: number,
		ang: number,
		count: number,
	): void => {
		const da = p.TWO_PI / count
		const rad = dim / 2
		p.beginShape()
		for (let i = 0; i < count; i++) {
			p.vertex(x + p.cos(ang + da * i) * rad, y + p.sin(ang + da * i) * rad)
		}
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circulosdentrocirculos2",
	})
}

new p5(sketch)
