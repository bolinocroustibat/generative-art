import type p5 from "p5"

export type PoseOptions = {
	// Arm segment length factor and its random range
	arm: number
	armRange: [number, number]
	// Hip width factor and its random range
	hip: number
	hipRange: [number, number]
	// Pull each leg angle a random amount toward pointing down
	legsDown: boolean
}

// Stick figure in a random pose around (xx, yy), sized by ss, with the current stroke
export const drawPose = (
	p: p5,
	xx: number,
	yy: number,
	ss: number,
	o: PoseOptions,
): void => {
	const seg = (x1: number, y1: number, ang: number, len: number) => {
		const x2 = x1 + Math.cos(ang) * len
		const y2 = y1 + Math.sin(ang) * len
		p.line(x1, y1, x2, y2)
		return [x2, y2]
	}
	const legAngle = (): number =>
		o.legsDown
			? p.lerp(p.random(p.TAU), p.HALF_PI, p.random(1))
			: p.random(p.TAU)

	let ang1 = p.PI + p.random(p.PI)
	ang1 = p.lerp(ang1, p.PI * 1.5, p.random(1))
	const hdx1 = xx + Math.cos(ang1) * ss * 0.32
	const hdy1 = yy + Math.sin(ang1) * ss * 0.32
	const bx1 = xx + Math.cos(ang1) * ss * 0.18
	const by1 = yy + Math.sin(ang1) * ss * 0.18
	const bx2 = xx + Math.cos(ang1 + p.PI) * ss * 0.18
	const by2 = yy + Math.sin(ang1 + p.PI) * ss * 0.18
	p.line(hdx1, hdy1, bx2, by2)

	// Shoulders and arms
	const ang2 = ang1 + p.random(-p.HALF_PI, p.HALF_PI)
	const amp1 = o.arm * p.random(...o.armRange)
	const hx1 = bx1 + Math.cos(ang2) * ss * amp1
	const hy1 = by1 + Math.sin(ang2) * ss * amp1
	const hx2 = bx1 + Math.cos(ang2 + p.PI) * ss * amp1
	const hy2 = by1 + Math.sin(ang2 + p.PI) * ss * amp1
	p.line(hx1, hy1, hx2, hy2)
	const amp3 = amp1 * p.random(1.4, 2.6)
	const [c1x, c1y] = seg(hx1, hy1, p.random(p.TAU), ss * amp3)
	seg(c1x, c1y, p.random(p.TAU), ss * amp3)
	const [c2x, c2y] = seg(hx2, hy2, p.random(p.TAU), ss * amp3)
	seg(c2x, c2y, p.random(p.TAU), ss * amp3)

	// Hips and legs
	const ang3 = ang1 + p.random(-p.HALF_PI, p.HALF_PI)
	const amp2 = o.hip * p.random(...o.hipRange)
	const cx1 = bx2 + Math.cos(ang3) * ss * amp2
	const cy1 = by2 + Math.sin(ang3) * ss * amp2
	const cx2 = bx2 + Math.cos(ang3 + p.PI) * ss * amp2
	const cy2 = by2 + Math.sin(ang3 + p.PI) * ss * amp2
	p.line(cx1, cy1, cx2, cy2)
	const amp8 = amp2 * p.random(1.4, 2.6) * 1.8
	const [r1x, r1y] = seg(cx1, cy1, legAngle(), ss * amp8)
	seg(r1x, r1y, legAngle(), ss * amp8)
	const [r2x, r2y] = seg(cx2, cy2, legAngle(), ss * amp8)
	seg(r2x, r2y, legAngle(), ss * amp8)
}
