/**
 * Where something is seen from near: from where one of the stage's own shots looks at it, and as far along that line
 * as makes it fill the picture. So nothing is between that was not before the shot, and all is seen from the side
 * that the stage was made to be seen from.
 */
import { Vector3 } from "three";
import type { StagePlan, Subject } from "../play";
import type { Seen } from "./drawn";

/** What has to be known of whoever is to be seen, and of the ground that they stand on. */
export type Heights = {
	groundAt(x: number, z: number): number;
	/** Metres from the ground to somebody's eyes. */
	eyes(who: string): number;
};
/** The shots are laid out for pictures as wide as this for their height. */
const WIDE = 16 / 9;
/** Degrees from the bottom of such a picture to its top. */
const FOV = 30;
/** How much of the picture is filled, from its middle to its edge. */
const FILLED = 0.92;
/** Metres that a head takes above the eyes with its hair or a hat, below them down to the hips, and to either side. */
const ABOVE = 0.3;
const BELOW = 1;
const ASIDE = 0.4;
/** As near as one comes to anybody. */
const NEAREST = 1.6;

/** Nothing, if no shot of the stage has all of it. */
export function near(
	{ heads, low }: Subject,
	{ shots, marks }: Pick<StagePlan, "shots" | "marks">,
	{ groundAt, eyes }: Heights,
): Seen | undefined {
	const points = [
		...heads.flatMap(({ who, at: [x, z] }) => {
			const high = groundAt(x, z) + eyes(who);
			return [high + ABOVE, high - BELOW].map((y) => new Vector3(x, y, z));
		}),
		...low.map(({ at: [x, z], high }) => {
			return new Vector3(x, groundAt(x, z) + high, z);
		}),
	];
	const middle = new Vector3();
	for (const it of points) middle.addScaledVector(it, 1 / points.length);
	/** Which way they are turned at the marks where they are: they are seen from before rather than from the side. */
	const turned = heads.flatMap(({ at: [x, z] }) =>
		Object.values(marks)
			.filter(({ at }) => Math.hypot(at[0] - x, at[1] - z) < 0.05)
			.map(({ spot }) => new Vector3(spot[0] - x, 0, spot[1] - z).normalize()),
	);
	const { above: _, ...rest } = shots;
	let best: { shot: Seen; far: number } | undefined;
	for (const shot of Object.values(rest)) {
		const { fore, right, up } = axes(new Vector3(...shot.eye), shot.to);
		const half = Math.tan((shot.fov * Math.PI) / 360);
		const inside = points.every((it) => {
			const from = it.clone().sub(new Vector3(...shot.eye));
			const deep = from.dot(fore) * half;
			return (
				Math.abs(from.dot(up)) <= deep &&
				Math.abs(from.dot(right)) + ASIDE <= deep * WIDE
			);
		});
		if (!inside) continue;
		const way = new Vector3(...shot.eye).sub(middle);
		const flat = way.clone().setY(0).normalize();
		const faced = turned.length
			? turned.reduce((sum, it) => sum + it.dot(flat), 0) / turned.length
			: 1;
		const far = way.length() / Math.max(0.3, faced);
		if (!best || far < best.far) best = { shot, far };
	}
	return best && brought(best.shot, points, middle);
}

function axes(eye: Vector3, to: Seen["to"]) {
	const fore = new Vector3(...to).sub(eye).normalize();
	const right = new Vector3().crossVectors(fore, UP).normalize();
	return { fore, right, up: new Vector3().crossVectors(right, fore) };
}
const UP = new Vector3(0, 1, 0);

/** The shot, turned to the middle of what is to be seen and brought so near that all of that just fills the picture. */
function brought(
	{ eye: from, fov }: Seen,
	points: readonly Vector3[],
	middle: Vector3,
): Seen {
	const eye = new Vector3(...from);
	const { fore, right, up } = axes(eye, middle.toArray());
	const own = points.map((it) => {
		const way = it.clone().sub(middle);
		return { x: way.dot(right), y: way.dot(up), z: way.dot(fore) };
	});
	const half = (all: number[]) => (Math.min(...all) + Math.max(...all)) / 2;
	const [x, y] = [half(own.map((it) => it.x)), half(own.map((it) => it.y))];
	const to = middle.clone().addScaledVector(right, x).addScaledVector(up, y);
	const most = eye.distanceTo(to);
	/** Metres from the middle at which all of it is in a picture of so many degrees. */
	const off = (angle: number) => {
		const filled = Math.tan((angle * Math.PI) / 360) * FILLED;
		const each = own.map((it) => {
			const wide = (Math.abs(it.x - x) + ASIDE) / WIDE;
			return Math.max(wide, Math.abs(it.y - y)) / filled - it.z;
		});
		return Math.max(NEAREST, ...each);
	};
	// (No further off than the shot itself, for something might be between: it takes in more instead.)
	let angle = FOV;
	while (angle < fov && off(angle) > most) angle++;
	const back = eye.sub(to).setLength(Math.min(most, off(angle)));
	return { eye: to.clone().add(back).toArray(), to: to.toArray(), fov: angle };
}
