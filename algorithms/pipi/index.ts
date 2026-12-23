import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Triangle = { p1: p5.Vector; p2: p5.Vector; p3: p5.Vector }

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

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const tri = (a: p5.Vector, b: p5.Vector, c: p5.Vector): Triangle => ({
		p1: a.copy(),
		p2: b.copy(),
		p3: c.copy(),
	})

	const mid = (a: p5.Vector, b: p5.Vector): p5.Vector =>
		p5.Vector.add(a, b).mult(0.5)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		p.background(rcol())
		p.push()
		// Processing keeps its default camera and only changes the projection
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		const fov = p.PI / p.random(2, 3.6)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 100)
		p.rotateX(p.random(0, p.PI * 0.5))

		const ts: Triangle[] = []
		const ang = p.random(p.TAU)
		const dis = p.width * p.random(2, 5)
		const da = p.TAU / 3
		ts.push(
			tri(
				p.createVector(p.cos(ang) * dis, p.sin(ang) * dis, 0),
				p.createVector(p.cos(ang + da) * dis, p.sin(ang + da) * dis, 0),
				p.createVector(p.cos(ang - da) * dis, p.sin(ang - da) * dis, 0),
			),
		)
		const sub = p.floor(p.random(3000))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(ts.length))
			const t = ts[ind]
			if (p.random(1) < 0.9) {
				ts.push(tri(t.p1, mid(t.p1, t.p2), mid(t.p1, t.p3)))
				ts.push(tri(t.p2, mid(t.p2, t.p3), mid(t.p2, t.p1)))
				ts.push(tri(t.p3, mid(t.p3, t.p1), mid(t.p3, t.p2)))
				ts.push(tri(mid(t.p1, t.p2), mid(t.p3, t.p2), mid(t.p3, t.p1)))
			} else {
				// A tetrahedron grows from the triangle
				const d = (Math.sqrt(6) / 3) * t.p1.dist(t.p2)
				const c = p5.Vector.add(t.p1, t.p2).add(t.p3).div(3)
				const n = p5.Vector.sub(t.p2, t.p1)
					.cross(p5.Vector.sub(t.p3, t.p1))
					.normalize()
					.mult(d)
				const np = p5.Vector.add(c, n)
				ts.push(tri(t.p1, t.p2, np))
				ts.push(tri(t.p2, t.p3, np))
				ts.push(tri(t.p3, t.p1, np))
			}
			ts.splice(ind, 1)
		}

		// The original was 960 x 960: black 1 px outlines on every triangle
		p.stroke(0)
		p.strokeWeight(p.min(p.width, p.height) / 960)
		p.beginShape(p.TRIANGLES)
		for (const t of ts) {
			rcol() // the original sets a fill it never uses
			const col = rcol()
			for (const v of [t.p1, t.p2, t.p3]) {
				p.fill(p.lerpColor(col, rcol(), p.random(0.1)))
				p.vertex(v.x, v.y, v.z)
			}
		}
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pipi",
	})
}

new p5(sketch)
