// Perspective view of a plane tilted around Y then X, seen from a 60 degree camera
// Returns a function mapping (x, y, z) around the screen center to [x, y, scale]
export const createTiltProjection = (
	rx: number,
	ry: number,
	viewHeight: number,
): ((x: number, y: number, z: number) => [number, number, number]) => {
	const eye = viewHeight / 2 / Math.tan(Math.PI / 6)
	const cx = Math.cos(rx)
	const sx = Math.sin(rx)
	const cy = Math.cos(ry)
	const sy = Math.sin(ry)
	return (x, y, z) => {
		const x1 = x * cy + z * sy
		const z1 = -x * sy + z * cy
		const y2 = y * cx - z1 * sx
		const z2 = y * sx + z1 * cx
		const f = eye / (eye - z2)
		return [x1 * f, y2 * f, f]
	}
}
