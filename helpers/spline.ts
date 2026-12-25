import { curvePoint } from "./curves.ts"

// Open Catmull-Rom spline through control points, walked by arc length: getPoint(v) with v
// in [0, 1] is the point at that share of the length. End points are repeated, so the
// curve reaches the first and last control points.

export type Vec = { x: number; y: number }

const clamp = (v: number, lo: number, hi: number): number =>
	Math.min(hi, Math.max(lo, v))

export class Spline {
	points: Vec[]
	dists: number[] = []
	length = 0

	constructor(points: Vec[]) {
		this.points = points
		const res = 10
		for (let i = 0; i <= points.length; i++) {
			let ndis = 0
			let ant = this.getPointLin(i)
			for (let j = 1; j <= res; j++) {
				const act = this.getPointLin(i + j / res)
				ndis += Math.hypot(act.x - ant.x, act.y - ant.y)
				ant = act
			}
			this.dists[i] = this.length
			if (points.length !== i) this.length += ndis
		}
	}

	getPointLin(v: number): Vec {
		const w = clamp(v, 0, this.points.length)
		return this.calculatePoint(Math.floor(w), w % 1)
	}

	getPoint(v: number): Vec {
		const d = clamp(v, 0, 1) * this.length
		let ind = 0
		let antLen = this.dists[ind]
		let actLen = this.dists[ind + 1]
		while (actLen < d && ind < this.points.length - 1) {
			ind++
			antLen = actLen
			actLen = this.dists[ind + 1]
		}
		const m = actLen > antLen ? (d - antLen) / (actLen - antLen) : 0
		return this.calculatePoint(ind, m)
	}

	getAngle(v: number): number {
		const dir = this.getDir(clamp(v, 0, 1))
		return Math.atan2(dir.y, dir.x)
	}

	calculatePoint(ind: number, m: number): Vec {
		const ps = this.points.length
		const p1 = this.points[clamp(ind - 1, 0, ps - 1)]
		const p2 = this.points[clamp(ind, 0, ps - 1)]
		const p3 = this.points[clamp(ind + 1, 0, ps - 1)]
		const p4 = this.points[clamp(ind + 2, 0, ps - 1)]
		return {
			x: curvePoint(p1.x, p2.x, p3.x, p4.x, m),
			y: curvePoint(p1.y, p2.y, p3.y, p4.y, m),
		}
	}

	getDir(v: number): Vec {
		const normalize = (a: Vec): Vec => {
			const m = Math.hypot(a.x, a.y)
			return m > 0 ? { x: a.x / m, y: a.y / m } : { x: 0, y: 0 }
		}
		const act = this.getPoint(v)
		const b = this.getPoint(clamp(v - 0.001, 0, 1))
		const f = this.getPoint(clamp(v + 0.001, 0, 1))
		const p1 = normalize({ x: act.x - b.x, y: act.y - b.y })
		const p2 = normalize({ x: f.x - act.x, y: f.y - act.y })
		return normalize({ x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 })
	}
}
