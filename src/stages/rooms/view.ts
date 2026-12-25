/** From where all of a room is seen: before the walls that are left away, and no further off than they frame it. */
import {
	boundsOf,
	ceilingOf,
	inside,
	type P,
	type RoomPlan,
	wallAt,
} from "../../algorithms/rooms";
import { cross, sub, unit, type V } from "../../algorithms/vector";

/** Pictures are so much wider than they are high. */
const ASPECT = 16 / 9;
/** Degrees from the bottom of the picture to its top: as a rule, and at the most. */
const [USUAL, MOST] = [42, 64];
const tanOf = (fov: number) => Math.tan((fov * Math.PI) / 360);

/** The rim of a picture: to the right and up, from its middle. */
const RIM: readonly P[] = [-1, -0.5, 0, 0.5, 1].flatMap((x): P[] =>
	Math.abs(x) === 1
		? [-1, 0, 1].map((y): P => [x, y])
		: [
				[x, -1],
				[x, 1],
			],
);

export type View = {
	eye: [number, number, number];
	to: [number, number, number];
	fov: number;
};
export type Seen = { x: number; y: number; far: number };
/** Where places are in a picture, 0 to 1 from its left and from its top, and how many metres before the eye. */
export function seenFrom({ eye, to, fov }: View) {
	const ahead = unit(sub(to, eye));
	const right = unit(cross(ahead, [0, 1, 0]));
	const over = cross(right, ahead);
	const tan = tanOf(fov);
	return ([x, z]: P, up: number): Seen => {
		const [a, b, c] = [x - eye[0], up - eye[1], z - eye[2]];
		const on = (of: V) => a * of[0] + b * of[1] + c * of[2];
		const far = on(ahead);
		return {
			x: 0.5 + on(right) / (tan * far * ASPECT) / 2,
			y: 0.5 - on(over) / (tan * far) / 2,
			far,
		};
	};
}
/** Whether all that one sees is of the room: no line of sight at the rim of the picture goes past a wall that is left away. */
export function frames(plan: RoomPlan, { eye, to, fov }: View) {
	const { outline } = plan;
	const { up } = ceilingOf(plan);
	const [x, y, z] = eye;
	const within = inside(outline, [x, z]);
	const ahead = unit(sub(to, eye));
	const right = unit(cross(ahead, [0, 1, 0]));
	const over = cross(right, ahead);
	const tan = tanOf(fov);
	const walls = plan.walls.map(({ away }, i) => ({
		...wallAt(plan, i),
		away: !!away,
	}));
	return RIM.every(([a, b]) => {
		const way = [0, 1, 2].map(
			(k) => ahead[k]! + (right[k]! * a * ASPECT + over[k]! * b) * tan * 1.02,
		) as unknown as V;
		const crossed = walls
			.flatMap(({ from, along, inward, long, away }) => {
				const off = (x - from[0]) * inward[0] + (z - from[1]) * inward[1];
				const t = -off / (way[0] * inward[0] + way[2] * inward[1]);
				if (!(t > 0)) return [];
				const at: P = [x + way[0] * t, z + way[2] * t];
				const on = (at[0] - from[0]) * along[0] + (at[1] - from[1]) * along[1];
				const high = y + way[1] * t;
				// (Below the floor or over the ceiling one has met these before the wall.)
				const open = away && high > 0 && high < up(at);
				return on < 0 || on > long ? [] : [{ t, away, open }];
			})
			.toSorted((p, q) => p.t - q.t);
		const [first, second] = within ? [{ open: true }, crossed[0]] : crossed;
		return !!first?.open && !!second && !second.open;
	});
}

export function wholeOf(plan: RoomPlan): View {
	const { outline, high } = plan;
	const { left, right, back, front } = boundsOf(outline);
	const middle = (left + right) / 2;
	const [y, aims] = [1.45, 1.25];
	const deep = front - back;
	/** So far off that the back half of the room fills the picture. */
	const near =
		back +
		deep * 0.72 +
		Math.max(
			((right - left) * 0.46) / (tanOf(USUAL) * ASPECT),
			(high * 0.5) / tanOf(USUAL),
		);
	/** How much of the back wall one sees from there, next to what is wanted. */
	const wanted = tanOf(USUAL) * (near - back);
	let best: View | undefined;
	let most = 0;
	for (let z = near; z > front - deep * 0.3; z -= 0.1) {
		const wide = Math.min(
			MOST,
			(Math.atan(wanted / (z - back)) * 360) / Math.PI,
		);
		for (let fov = wide; fov > USUAL - 8; fov -= 2) {
			const seen = tanOf(fov) * (z - back);
			if (seen <= most * 1.02) break;
			const view: View = { eye: [middle, y, z], to: [middle, aims, back], fov };
			if (!frames(plan, view)) continue;
			[best, most] = [view, seen];
			break;
		}
	}
	return (
		best ?? { eye: [middle, y, front], to: [middle, aims, back], fov: MOST }
	);
}
