/** The outline of a room, and where its walls are: each has places of its own, along it, up, and into the room. */
import { clamp, type V } from "../vector";
import type { Asked, P, RoomPlan } from "./kinds";

export const gap = (a: P, b: P) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const after = <T>(list: readonly T[], i: number, by = 1): T =>
	list[(i + by + list.length) % list.length]!;

type Outlined = Pick<RoomPlan, "outline">;
/** A wall as whoever stands before it in the room has it: x from its left end along it, y up, and z towards them. */
export function wallAt({ outline }: Outlined, i: number) {
	const [a, b] = [outline[i]!, after(outline, i)];
	const long = gap(a, b);
	const [dx, dz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
	const at = (x: number, y: number, z = 0): V => [
		a[0] + dx * x - dz * z,
		y,
		a[1] + dz * x + dx * z,
	];
	return {
		long,
		from: a,
		/** The way along it, and the way into the room. */
		along: [dx, dz] as P,
		inward: [-dz, dx] as P,
		/** Radians that it is turned to the left from one at the back, as seen from above. */
		turn: Math.atan2(-dz, dx),
		at,
		/** The same on the ground. */
		on: (x: number, z = 0): P => {
			const [ax, , az] = at(x, 0, z);
			return [ax, az];
		},
	};
}
export type WallAt = ReturnType<typeof wallAt>;

export function inside(outline: readonly P[], [x, z]: P) {
	let is = false;
	outline.forEach(([ax, az], i) => {
		const [bx, bz] = after(outline, i);
		if (az > z !== bz > z && x < ax + ((bx - ax) * (z - az)) / (bz - az))
			is = !is;
	});
	return is;
}
/** Metres from a place to the nearest of the walls. */
export function toWalls(outline: readonly P[], [x, z]: P) {
	let least = Infinity;
	for (const [i, [ax, az]] of outline.entries()) {
		const [bx, bz] = after(outline, i);
		const [ux, uz] = [bx - ax, bz - az];
		const t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz));
		least = Math.min(least, Math.hypot(x - ax - t * ux, z - az - t * uz));
	}
	return least;
}
/** Twice the area of a shape, less than 0 if it goes round the other way. */
export const doubled = (shape: readonly P[]) =>
	shape.reduce((sum, [x, z], i) => {
		const [a, b] = after(shape, i);
		return sum + x * b - a * z;
	}, 0);
/** From where to where it goes, each way. */
export function boundsOf(outline: readonly P[]) {
	const [xs, zs] = [0, 1].map((k) => outline.map((p) => p[k]!)) as [
		number[],
		number[],
	];
	return {
		left: Math.min(...xs),
		right: Math.max(...xs),
		back: Math.min(...zs),
		front: Math.max(...zs),
	};
}
/** How far one turns at a corner: less than 0 where it stands into the room. */
export function bendAt(outline: readonly P[], i: number) {
	const [a, b, c] = [after(outline, i, -1), outline[i]!, after(outline, i)];
	const [ux, uz, vx, vz] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]];
	return Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz);
}
/** Whether from everywhere in it one sees everywhere else. */
export const isOpen = (outline: readonly P[]) =>
	outline.every((_, i) => bendAt(outline, i) >= -1e-9);

/** Whether two straight lines cross. */
export function crosses([ax, az]: P, [bx, bz]: P, [cx, cz]: P, [dx, dz]: P) {
	const side = (
		px: number,
		pz: number,
		qx: number,
		qz: number,
		x: number,
		z: number,
	) => (qx - px) * (z - pz) - (qz - pz) * (x - px);
	return (
		side(ax, az, bx, bz, cx, cz) * side(ax, az, bx, bz, dx, dz) < -1e-9 &&
		side(cx, cz, dx, dz, ax, az) * side(cx, cz, dx, dz, bx, bz) < -1e-9
	);
}

type Cornered = Exclude<Asked["shape"], "hexagon" | "octagon" | "round">;
const cornered: Record<Cornered, (w: number, d: number) => P[]> = {
	box: (w, d) => [
		[-w / 2, -d / 2],
		[w / 2, -d / 2],
		[w / 2, d / 2],
		[-w / 2, d / 2],
	],
	// (Its arm goes back on the right.)
	L: (w, d) => [
		[-w / 2, -d * 0.08],
		[w * 0.08, -d * 0.08],
		[w * 0.08, -d / 2],
		[w / 2, -d / 2],
		[w / 2, d / 2],
		[-w / 2, d / 2],
	],
	T: (w, d) => [
		[-w / 2, -d * 0.05],
		[-w * 0.2, -d * 0.05],
		[-w * 0.2, -d / 2],
		[w * 0.2, -d / 2],
		[w * 0.2, -d * 0.05],
		[w / 2, -d * 0.05],
		[w / 2, d / 2],
		[-w / 2, d / 2],
	],
	bay: (w, d) => [
		[-w / 2, -d * 0.3],
		[-w * 0.27, -d * 0.3],
		[-w * 0.17, -d / 2],
		[w * 0.17, -d / 2],
		[w * 0.27, -d * 0.3],
		[w / 2, -d * 0.3],
		[w / 2, d / 2],
		[-w / 2, d / 2],
	],
};
/** So many corners round it, with a wall in the middle of the back, as wide and as deep as is asked. */
function ring(n: number, w: number, d: number): P[] {
	const all = Array.from({ length: n }, (_, i): P => {
		const a = -Math.PI / 2 - Math.PI / n + (i * 2 * Math.PI) / n;
		return [Math.cos(a), Math.sin(a)];
	});
	const { right, front } = boundsOf(all);
	return all.map(([x, z]) => [((x / right) * w) / 2, ((z / front) * d) / 2]);
}
export const outlineOf = (
	shape: Exclude<Asked["shape"], "round">,
	w: number,
	d: number,
): P[] =>
	shape === "hexagon"
		? ring(6, w, d)
		: shape === "octagon"
			? ring(8, w, d)
			: cornered[shape](w, d);

/** A piece of a curved wall is no longer than this. */
const PIECE = 0.36;
/** One looks in through walls that face away from whoever looks in, or nearly. */
export const isAway = (inward: P) => inward[1] < -0.3;
/**
 * A round room. What is flat in a wall wants a flat wall: each of `wides` metres gets one, from the left round by the
 * back to the right, evenly; between them, and in front, it is a curve. Those that there is no room for are left out.
 */
export function rounded(w: number, d: number, wides: readonly number[]) {
	const many = 720;
	/** Places round it, from the front by the left, and how far it is to each. */
	const all = Array.from({ length: many + 1 }, (_, i): P => {
		const a = Math.PI / 2 + (i / many) * Math.PI * 2;
		return [(Math.cos(a) * w) / 2, (Math.sin(a) * d) / 2];
	});
	const far = [0];
	for (let i = 1; i <= many; i++)
		far.push(far[i - 1]! + gap(all[i - 1]!, all[i]!));
	const long = far[many]!;
	const at = (s: number): P => {
		let [low, high] = [0, many];
		while (high - low > 1) {
			const middle = (low + high) >> 1;
			if (far[middle]! <= s) low = middle;
			else high = middle;
		}
		const t = (s - far[low]!) / (far[high]! - far[low]!);
		const [a, b] = [all[low]!, all[high]!];
		return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
	};
	/** From where on the wall is seen: the same on both sides. */
	const first =
		far[
			all.findIndex((a, i) => {
				const b = all[i + 1];
				if (!b) return true;
				const l = gap(a, b);
				return !isAway([-(b[1] - a[1]) / l, (b[0] - a[0]) / l]);
			})
		]!;
	const free = long - 2 * first;
	/** How much of the curve a flat wall takes that begins there. */
	const takes = (from: number, wide: number) => {
		const start = at(from);
		let to = from + wide;
		for (let k = 0; k < 12; k++) {
			const short = wide - gap(start, at(to));
			if (short < 1e-4 || to >= long) break;
			to += short * 1.2;
		}
		return to - from;
	};
	const kept = [...wides];
	let own: number[] = [];
	let between = 0;
	for (;;) {
		own = [...kept];
		// (How much each takes hangs on where it is, and that on how much the others take.)
		for (let round = 0; round < 4; round++) {
			between =
				(free - own.reduce((sum, it) => sum + it, 0)) / (kept.length + 1);
			let s = first;
			own = kept.map((wide, i) => {
				s += Math.max(0, between);
				const more = takes(s, wide);
				s += own[i]!;
				return more;
			});
		}
		if (between >= 0) break;
		kept.pop();
	}
	const stops: { s: number; flat?: number }[] = [];
	const curve = (from: number, to: number) => {
		// (What is next to nothing goes to what is before it.)
		if (to - from < 0.1) return;
		const n = Math.max(1, Math.ceil((to - from) / PIECE));
		for (let k = 0; k < n; k++) stops.push({ s: from + ((to - from) * k) / n });
	};
	curve(0, first);
	let s = first;
	for (const [i, more] of own.entries()) {
		curve(s, s + between);
		s += between;
		stops.push({ s, flat: i });
		s += more;
	}
	curve(s, long - first);
	curve(long - first, long);
	return {
		outline: stops.map(({ s }) => at(s)),
		/** Of each wall which of those it is, if it is one. */
		flats: stops.map(({ flat }) => flat),
	};
}

/** The same outline so many metres further in, corner by corner. */
export function within(outline: readonly P[], by: number): P[] {
	const n = outline.length;
	return outline.map((p, i) => {
		const [a, b] = [(i + n - 1) % n, i].map(
			(k) => wallAt({ outline }, k).inward,
		) as [P, P];
		const k = by / Math.max(0.2, 1 + a[0] * b[0] + a[1] * b[1]);
		return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
	});
}
