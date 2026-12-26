/** What stands out of a horse's head: its ears and its eyes, with the lids that shut over them. */
import { add, cross, mix, scale, smooth, unit, type V } from "../vector";
import type { Measures } from "./build";
import type { Painter, Rgb } from "./coat";
import { gathered } from "./lying";
import type { Skinned } from "./skin";
import type { Skeleton } from "./skeleton";

const only = (bone: string) => new Map([[bone, 1]]);
/** A place out of its own middle: aside, along the head and out of it, to the one side. */
const axesOf = ({ head }: Skeleton, side: number) => ({
	aside: [side, 0, 0] as V,
	along: [0, ...head.along] as V,
	out: [0, ...head.out] as V,
});

/** Two leaves rolled to a cup that is open ahead and a little to the side. */
export function earsOf(
	m: Measures,
	bones: Skeleton,
	painter: Painter,
): Skinned {
	const all = gathered();
	const long = (0.09 + 0.012 * m.head - 0.01 * m.dish) * m.high;
	const wide = long * (0.235 + 0.03 * m.heavy);
	const [UP, ROUND] = [9, 12];
	for (const side of [1, -1]) {
		const name = side > 0 ? "earL" : "earR";
		const { aside, along, out } = axesOf(bones, side);
		const [x, y, z] = bones.spots.ear;
		const root = add([x * side, y, z], out, -0.012 * m.high);
		// (It stands out of the head and back a little, its tip turned in.)
		const up = unit(add(add(out, along, -0.42), aside, 0.2));
		const ahead = unit(add(add(along, aside, 0.75), up, -0.1));
		const right = cross(up, ahead);
		const front = cross(right, up);
		const shell = (inner: 0 | 1) => {
			let before: number[] | undefined;
			for (let i = 0; i <= UP; i++) {
				const t = i / UP;
				const r =
					wide *
					(0.62 +
						0.62 *
							Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92)) ** 0.8 *
							(1 - 0.35 * t)) *
					Math.sqrt(Math.max(0.0006, 1 - t ** 3.4));
				/** From where it is open round to there again: a tube at its root, a leaf above. */
				const open = mix(0.15, 1.15, smooth(0, 0.42, t));
				const lean = 0.1 * long * Math.sin(Math.PI * t) - 0.05 * long * t * t;
				const middle = add(
					add(root, up, t * long),
					aside,
					lean * 0.9 - 0.14 * long * t ** 3,
				);
				const row = Array.from({ length: ROUND + 1 }, (_, k) => {
					const turn = open + (k / ROUND) * (2 * Math.PI - 2 * open);
					const way = add(scale(front, Math.cos(turn)), right, Math.sin(turn));
					const near = inner ? 1 - 0.13 * Math.sin((Math.PI * k) / ROUND) : 1;
					const [c0, c1, c2] = painter.ear(inner, t);
					return all.corner(
						add(middle, way, r * near),
						unit(add(scale(way, inner ? -1 : 1), up, 0.15)),
						only(name),
						{ r: c0, g: c1, b: c2 },
					);
				});
				if (before)
					for (let k = 0; k < ROUND; k++) {
						const [a, b, c, d] = [
							before[k]!,
							before[k + 1]!,
							row[k + 1]!,
							row[k]!,
						];
						if (inner) all.face(a, d, c, b);
						else all.face(a, b, c, d);
					}
				before = row;
			}
		};
		shell(0);
		shell(1);
	}
	return painted(all.done());
}

/** Corners with a colour each, their own three numbers put together. */
export function painted(it: Skinned): Skinned {
	const { r, g, b, ...rest } = it.extra;
	const data = new Float32Array(it.position.length);
	r!.data.forEach((_, i) =>
		data.set([r!.data[i]!, g!.data[i]!, b!.data[i]!], i * 3),
	);
	return { ...it, extra: { ...rest, painted: { size: 3, data } } };
}

const IRIS: Rgb = [0.2, 0.125, 0.09];
const PUPIL: Rgb = [0.045, 0.035, 0.035];
const WHITE: Rgb = [0.55, 0.49, 0.45];
/** How large an eye is and where its middle is, on the left. */
export function eyeOf(bones: Skeleton) {
	const L = bones.head.long;
	const [, y, z] = bones.spots.eye;
	return { round: 0.064 * L, at: [0.078 * L, y, z] as V };
}
/** Both eyes: a ball with a dark iris and a pupil that lies across; and over each a lid above and one below. */
export function eyesOf(bones: Skeleton, painter: Painter) {
	const eyes = gathered();
	const lids = gathered();
	const { round, at } = eyeOf(bones);
	const [RINGS, ROUND] = [10, 20];
	for (const side of [1, -1]) {
		const { along, out } = axesOf(bones, side);
		// (It looks to the side, and ahead a little.)
		const look = unit(add([side, 0, 0], along, 0.3));
		const fore = unit(cross(out, look));
		const over = cross(look, fore);
		const middle: V = [at[0] * side, at[1], at[2]];
		const ball = (turn: number, off: number, r: number) => {
			const way = add(
				scale(look, Math.cos(off)),
				add(scale(fore, Math.cos(turn)), over, Math.sin(turn)),
				Math.sin(off),
			);
			return { at: add(middle, way, r), way };
		};
		let before: number[] | undefined;
		for (let i = 0; i <= RINGS; i++) {
			const off = (i / RINGS) * 1.7;
			const row = Array.from({ length: ROUND }, (_, k) => {
				const turn = (k / ROUND) * 2 * Math.PI;
				const { at: place, way } = ball(turn, off, round);
				const wide =
					off / Math.hypot(Math.cos(turn) / 0.42, Math.sin(turn) / 0.2) ** -1;
				const [r, g, b] = wide < 1 ? PUPIL : off < 0.98 ? IRIS : WHITE;
				return eyes.corner(place, way, only(side > 0 ? "eyeL" : "eyeR"), {
					r,
					g,
					b,
				});
			});
			if (before)
				for (let k = 0; k < ROUND; k++) {
					const n = (k + 1) % ROUND;
					const [a, b, c, d] = [before[k]!, before[n]!, row[n]!, row[k]!];
					// (`fore`, `over` and `look` go round the other way on the right.)
					eyes.face(a, d, c, b);
				}
			before = row;
		}
		// The lids go round the line through the corners of the eye, along the head.
		const [r0, g0, b0] = painter.lid;
		const [HIGH, LONG] = [5, 12];
		for (const upper of [true, false]) {
			let last: number[] | undefined;
			for (let i = 0; i <= HIGH; i++) {
				const up = upper
					? mix(0.5, 1.75, i / HIGH)
					: mix(-0.66, -1.75, i / HIGH);
				const row = Array.from({ length: LONG + 1 }, (_, k) => {
					const a = mix(-1.5, 1.5, k / LONG);
					// (Nearer to the corners the opening closes.)
					const lift = upper
						? up * (i === 0 ? Math.cos(a * 0.9) ** 0.8 : 1)
						: up * (i === 0 ? Math.cos(a * 0.9) ** 0.6 : 1);
					const flat = Math.cos(a);
					const way = add(
						scale(fore, Math.sin(a)),
						add(scale(look, Math.cos(lift)), over, Math.sin(lift)),
						flat,
					);
					return lids.corner(
						add(middle, way, round * 1.08),
						way,
						only(upper ? (side > 0 ? "lidL" : "lidR") : "head"),
						{ r: r0, g: g0, b: b0 },
					);
				});
				if (last)
					for (let k = 0; k < LONG; k++) {
						const [a, b, c, d] = [last[k]!, last[k + 1]!, row[k + 1]!, row[k]!];
						if (upper) lids.face(a, b, c, d);
						else lids.face(a, d, c, b);
					}
				last = row;
			}
		}
	}
	return { eyes: painted(eyes.done()), lids: painted(lids.done()) };
}
