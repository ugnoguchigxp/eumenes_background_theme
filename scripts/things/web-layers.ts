/**
 * What lies closely over something of another colour (a line on a panel, a picture behind its glass) has to be over it in a
 * file as well (./web.ts), whose corners are at whole steps: in one plane the two would flicker through each other.
 */
import { cross, dot, length, sub, type V } from "../../src/algorithms/vector";

/** `color`: red, green, blue and how much it hides; of what has a picture, `PICTURED`. `thin`: it is seen from behind as well. */
export type Face = {
	at: readonly [V, V, V];
	color: readonly number[];
	thin: boolean;
};
export const PICTURED: Face["color"] = [2, 2, 2, 1];
/** A place on a face, the way it looks, how much of its skin that stands for, the colour that is on top there, and those of others under it: how high each is, and which. `alike`: how high others are that have the colour of the top as well. */
type Layer = {
	at: V;
	look: V;
	skin: number;
	top: Found;
	alike: readonly number[];
	under: readonly Found[];
};
type Found = { high: number; color: Face["color"] };

/** So many cells there are along the longest side, to find the faces about a place. */
const CELLS = 24;
/** Two colours closer to each other than this are the same: nobody sees which is on top. */
const LIKE = 0.03;
const isLike = (a: Face["color"], b: Face["color"]) =>
	a.every((v, k) => Math.abs(v - b[k]!) < LIKE);

type Known = Face & { look: V };
/** Where a face is looked at: in its middle and towards each of its corners. */
const LOOKED = [
	[1 / 3, 1 / 3, 1 / 3],
	[0.6, 0.2, 0.2],
	[0.2, 0.6, 0.2],
	[0.2, 0.2, 0.6],
] as const;
const placesOn = ({ at: [a, b, c] }: Face) =>
	LOOKED.map(
		([p, q, r]) => a.map((v, k) => v * p + b[k]! * q + c[k]! * r) as never as V,
	);
/** The faces about these places. `near`: metres that are looked at above and below each. */
function found(
	faces: readonly Face[],
	places: readonly V[],
	long: number,
	near: number,
) {
	const cell = long / CELLS;
	const nameOf = (at: V) => {
		const [x, y, z] = at.map((v) => Math.floor(v / cell) + CELLS) as [
			number,
			number,
			number,
		];
		return (x * 1000 + y) * 1000 + z;
	};
	const cells = new Map(places.map((at) => [nameOf(at), [] as Known[]]));
	const all = faces.flatMap((face): Known[] => {
		const [a, b, c] = face.at;
		const look = cross(sub(b, a), sub(c, a));
		const size = length(look);
		return size > 1e-12
			? [{ ...face, look: look.map((v) => v / size) as never as V }]
			: [];
	});
	for (const face of all) {
		const [from, to] = [Math.min, Math.max].map((end, i) =>
			[0, 1, 2].map((k) =>
				Math.floor(
					(end(...face.at.map((v) => v[k]!)) + (i ? near : -near)) / cell,
				),
			),
		) as [number[], number[]];
		for (let x = from[0]!; x <= to[0]!; x++)
			for (let y = from[1]!; y <= to[1]!; y++)
				for (let z = from[2]!; z <= to[2]!; z++) {
					const own = cells.get(
						((x + CELLS) * 1000 + y + CELLS) * 1000 + z + CELLS,
					);
					if (!own) continue;
					const middle: V = [
						(x + 0.5) * cell,
						(y + 0.5) * cell,
						(z + 0.5) * cell,
					];
					if (Math.abs(dot(sub(middle, face.at[0]), face.look)) <= cell + near)
						own.push(face);
				}
	}
	/** What is over and under a place and looks the same way: the highest first. */
	const about = (at: V, look: V) =>
		cells
			.get(nameOf(at))!
			.flatMap((face) => {
				const same = dot(face.look, look);
				if ((face.thin ? Math.abs(same) : same) < 0.999) return [];
				const high = dot(sub(face.at[0], at), face.look) / same;
				if (Math.abs(high) > near) return [];
				const on = at.map((v, k) => v + look[k]! * high) as never as V;
				const isIn = face.at.every((from, k) => {
					const edge = sub(face.at[(k + 1) % 3]!, from);
					return dot(cross(edge, sub(on, from)), face.look) >= 0;
				});
				return isIn ? [{ high, color: face.color }] : [];
			})
			.toSorted((a, b) => b.high - a.high);
	return { all, about };
}
/** Where on a thing something lies over something else, from `least` to `near` metres. */
export function layersOf(
	faces: readonly Face[],
	long: number,
	{ least, near }: { least: number; near: number },
): Layer[] {
	const { all, about } = found(faces, faces.flatMap(placesOn), long, near);
	return all.flatMap((face) => {
		const [a, b, c] = face.at;
		const skin = length(cross(sub(b, a), sub(c, a))) / 2 / LOOKED.length;
		const back = face.look.map((v) => -v) as never as V;
		const looks = face.thin ? [face.look, back] : [face.look];
		return placesOn(face).flatMap((at) =>
			looks.flatMap((look) => {
				const [top, ...rest] = about(at, look);
				const under = rest.filter(
					({ color, high }) =>
						!isLike(color, top!.color) && top!.high - high >= least,
				);
				if (!top || !under.length) return [];
				const alike = rest
					.filter(({ color }) => isLike(color, top.color))
					.map(({ high }) => high);
				return [{ at, look, skin, top, alike, under }];
			}),
		);
	});
}

/** On how many square metres of these it is not over all the others any more, by `least` metres. */
export function sunken(
	layers: readonly Layer[],
	faces: readonly Face[],
	long: number,
	{ least, near }: { least: number; near: number },
) {
	if (!layers.length) return 0;
	const places = layers.map(({ at }) => at);
	const { about } = found(faces, places, long, near * 1.5);
	return layers.reduce((sum, { at, look, skin, top, alike, under }) => {
		const there = about(at, look);
		// (Each is the one that is closest to where it was. At its edge there may be nothing left of it.)
		const nowOf = (was: Found) =>
			there
				.filter(({ color }) => isLike(color, was.color))
				.toSorted(
					(a, b) => Math.abs(a.high - was.high) - Math.abs(b.high - was.high),
				)[0]?.high;
		// (Where there are no more of its colour than there were under it, it is the top itself that ends there.)
		const [now, others] = [
			there
				.filter(
					({ color, high }) =>
						isLike(color, top.color) && Math.abs(high) <= near,
				)
				.map(({ high }) => high),
			alike,
		].map((all) =>
			all.filter((v, i) => !i || Math.abs(v - all[i - 1]!) > near / 1000),
		) as [number[], number[]];
		const high = now.length > others.length ? now[0]! : Infinity;
		const isOver = under.every((was) => {
			const low = nowOf(was);
			return low === undefined || high - low >= least;
		});
		return isOver ? sum : sum + skin;
	}, 0);
}
