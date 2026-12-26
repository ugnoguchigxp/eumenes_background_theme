/** Strokes as flat ribbons, a little broader than they are, for what is drawn beside them too. */
import type { Mesh } from "../mesh";

export type Dot = readonly [x: number, y: number, much: number];
export type Stroke = {
	/** Where it goes, in metres; and how broad it is there, 1 is all of `broad`. */
	places: Dot[];
	broad: number;
	/** How large its letter is. */
	em: number;
	marked: boolean;
	/** It goes round its corners. */
	round?: true;
};

/** Where a line turns by more than this it has a corner, and by more than that it goes back: there it begins anew. In radians. */
const [CORNER, BACK] = [1, 2];
/** Turned by less, two pieces of a ribbon have their corners in common. */
const HARDLY = 0.05;
/** Turned by more, a ribbon goes round its outer side, in steps of so much: it would come to a point there. */
const ROUND = 0.35;
/** How much of the ribbon there is on either side, as a part of how broad the stroke is: half of that is the stroke. */
const HALF = 1.2;

const turnOf = (a: Dot, b: Dot, c: Dot) => {
	const by =
		Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
	return Math.atan2(Math.sin(by), Math.cos(by));
};
const apart = (a: Dot, b: Dot) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const between = (a: Dot, b: Dot, t: number): Dot => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
];

/** Bends for the angles of a line, but for its corners (Chaikin's way). */
export function eased({ places, em, round }: Stroke): Dot[] {
	const near = em * 0.004;
	let now = places.filter((it, i) => !i || apart(places[i - 1]!, it) > near);
	for (let k = 0; k < (round ? 3 : 2); k++) {
		const next: Dot[] = [now[0]!];
		for (let i = 1; i + 1 < now.length; i++) {
			const [a, b, c] = [now[i - 1]!, now[i]!, now[i + 1]!];
			const sharp = Math.abs(turnOf(a, b, c)) > CORNER;
			// (In a hurry one is round the corner before one has been in it.)
			if (sharp && !round) next.push(b);
			else next.push(between(b, a, 0.25), between(b, c, 0.25));
		}
		if (now.length > 1) next.push(now.at(-1)!);
		now = next.filter((it, i) => !i || apart(next[i - 1]!, it) > near);
	}
	return now;
}

/**
 * All of them as one shape at z = 0 that looks along +z. Its corners know: `on`, how far they are from the middle of the
 * stroke, how far along it and how long that is, in metres, and at what part of all the writing, 0 to 1, that is
 * reached; and `own`: a number of the stroke's own, half of how broad it is there, and 1 for the other colour.
 */
export function ribbons(strokes: readonly Stroke[]): Mesh {
	const position: number[] = [];
	const on: number[] = [];
	const own: number[] = [];
	const index: number[] = [];
	/** What is written before, in metres. */
	let before = 0;
	for (const [number, stroke] of strokes.entries()) {
		const { broad, marked } = stroke;
		const half = broad * HALF;
		const path = eased(stroke);
		if (path.length < 2) {
			const [x, y, much] = path[0]!;
			path.push([x + broad * 0.05, y, much]);
		}
		// Cut where it goes back.
		const cuts = [0];
		for (let i = 1; i + 1 < path.length; i++)
			if (Math.abs(turnOf(path[i - 1]!, path[i]!, path[i + 1]!)) > BACK)
				cuts.push(i);
		cuts.push(path.length - 1);
		for (let c = 1; c < cuts.length; c++) {
			const run = path.slice(cuts[c - 1], cuts[c]! + 1);
			const longs = run.map((it, i) => (i ? apart(run[i - 1]!, it) : 0));
			const long = longs.reduce((sum, v) => sum + v, 0);
			/** A corner: so far to the left of the line from place `i` on, and so far along that. */
			const corner = (i: number, k: number, left: number, along: number) => {
				const [a, b] = [run[i]!, run[i + 1]!];
				const d = longs[i + 1]!;
				const [x, y] = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
				const [px, py, much] = run[k]!;
				position.push(px + x * along - y * left, py + y * along + x * left, 0);
				let at = along;
				for (let j = 1; j <= k; j++) at += longs[j]!;
				on.push(left, at, long, before + at);
				own.push(number, (broad / 2) * much, Number(marked));
				return position.length / 3 - 1;
			};
			/** Round the outer side of where it turns by so much, from the one piece to the next. */
			const bend = (i: number, turn: number, middle: number, first: number) => {
				const [a, b] = [run[i - 1]!, run[i]!];
				const side = -Math.sign(turn);
				const goes =
					Math.atan2(b[1] - a[1], b[0] - a[0]) + (side * Math.PI) / 2;
				const steps = Math.ceil(Math.abs(turn) / ROUND);
				let last = first;
				for (let k = 1; k <= steps; k++) {
					const now = corner(i - 1, i, side * half, 0);
					const to = goes + (turn * k) / steps;
					position[now * 3] = b[0] + Math.cos(to) * half;
					position[now * 3 + 1] = b[1] + Math.sin(to) * half;
					index.push(...(side < 0 ? [middle, last, now] : [middle, now, last]));
					last = now;
				}
			};
			/** The corners that the next piece begins with, from its right to its left. */
			let from = [corner(0, 0, -half, -half), corner(0, 0, half, -half)];
			for (let i = 1; i < run.length; i++) {
				const next = run[i + 1];
				const turn = next ? turnOf(run[i - 1]!, run[i]!, next) : 0;
				/** Both pieces end on the line that halves the angle between them; within the bend no further back than they are long. */
				const slip = Math.tan(turn / 2) * half;
				const most = next ? Math.min(longs[i]!, longs[i + 1]!) * 0.95 : 0;
				const round = Math.abs(turn) > ROUND;
				const by = [-1, 1].map((side) => {
					const along = -side * slip;
					if (along < 0) return Math.max(along, -most);
					return round ? 0 : along;
				}) as [number, number];
				/** The corners at place `i` of the piece that is there before it, or after it. */
				const ends = (piece: number, way: 1 | -1) => [
					corner(piece, i, -half, way * by[0]),
					...(round ? [corner(piece, i, 0, 0)] : []),
					corner(piece, i, half, way * by[1]),
				];
				const to = next
					? ends(i - 1, 1)
					: [corner(i - 1, i, -half, half), corner(i - 1, i, half, half)];
				for (let k = 1; k < from.length; k++)
					index.push(from[k - 1]!, to[0]!, from[k]!);
				for (let k = 1; k < to.length; k++)
					index.push(from.at(-1)!, to[k - 1]!, to[k]!);
				if (round && next) bend(i, turn, to[1]!, turn > 0 ? to[0]! : to[2]!);
				if (next) from = Math.abs(turn) < HARDLY ? to : ends(i, -1);
			}
			before += long;
		}
		// (The way to the next one takes time too.)
		before += stroke.em * 0.15;
	}
	for (let i = 3; i < on.length; i += 4)
		on[i] = Math.min(1, Math.max(0, on[i]! / before));
	const many = position.length / 3;
	return {
		position: Float32Array.from(position),
		normal: Float32Array.from({ length: many * 3 }, (_, i) =>
			i % 3 === 2 ? 1 : 0,
		),
		index: Uint32Array.from(index),
		extra: {
			on: { size: 4, data: Float32Array.from(on) },
			own: { size: 3, data: Float32Array.from(own) },
		},
	};
}
