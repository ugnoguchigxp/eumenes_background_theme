/** What has to stay in sight: whatever grows or stands before it is to be lower, or not there at all. */

type Spot = readonly [x: number, z: number];
/**
 * Straight from an eye that is `up` high to what one is to see from there, from `low` metres on upwards and so far to
 * either side of it. Heights count from the way's own face.
 */
export type Sight = {
	eye: Spot;
	to: Spot;
	up: number;
	low: number;
	half: number;
};

/** How high something may stand that is `round` metres wide about a place; Infinity where nothing is seen past it. */
export function mostAt(
	sights: readonly Sight[],
	x: number,
	z: number,
	round: number,
) {
	let most = Infinity;
	for (const { eye, to, up, low, half } of sights) {
		const [dx, dz] = [to[0] - eye[0], to[1] - eye[1]];
		const long = Math.hypot(dx, dz);
		const on = ((x - eye[0]) * dx + (z - eye[1]) * dz) / long;
		if (on < -round || on > long) continue;
		const aside = Math.abs((z - eye[1]) * dx - (x - eye[0]) * dz) / long;
		if (aside > round + (half * Math.max(0, on)) / long) continue;
		most = Math.min(most, up + ((low - up) * Math.max(0, on)) / long);
	}
	return most;
}
