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
/** A place on a face, the way it looks, and the colour that is on top there. */
type Sample = { at: V; look: V; color: Face["color"] };

/** So many cells there are along the longest side, to find the faces about a place. */
const CELLS = 24;
/** Two colours closer to each other than this are the same: nobody sees which is on top. */
const LIKE = 0.03;
/** In metres: what is no further apart is at one place to begin with. */
const APART = 1e-6;

const isLike = (a: Face["color"], b: Face["color"]) =>
	a.every((v, k) => Math.abs(v - b[k]!) < LIKE);

type Known = Face & { look: V };
/** The faces, by where they are. `near`: metres that are looked at above and below a place. */
function found(faces: readonly Face[], long: number, near: number) {
	const cell = long / CELLS;
	const cells = new Map<string, Known[]>();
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
					const middle: V = [
						(x + 0.5) * cell,
						(y + 0.5) * cell,
						(z + 0.5) * cell,
					];
					if (Math.abs(dot(sub(middle, face.at[0]), face.look)) > cell + near)
						continue;
					const name = `${x} ${y} ${z}`;
					const own = cells.get(name);
					if (own) own.push(face);
					else cells.set(name, [face]);
				}
	}
	/** What is over and under a place and looks the same way: the highest first. */
	const about = (at: V, look: V) =>
		(cells.get(at.map((v) => Math.floor(v / cell)).join(" ")) ?? [])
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
type Found = ReturnType<ReturnType<typeof found>["about"]>;
/** By how much the highest is over the next one of another colour; that of `color` if it is said, and less than 0 if that is under it. */
function over(all: Found, color = all[0]?.color) {
	const own = color && all.find((it) => isLike(it.color, color));
	const other = color && all.find((it) => !isLike(it.color, color));
	return own && other ? own.high - other.high : undefined;
}

/** Where on a thing something lies over something else that is no further than `near` metres. */
export function layersOf(
	faces: readonly Face[],
	long: number,
	near: number,
): Sample[] {
	const { all, about } = found(faces, long, near);
	return all.flatMap(({ at: [a, b, c], look, thin }) => {
		const at = a.map((v, k) => (v + b[k]! + c[k]!) / 3) as never as V;
		const back = look.map((v) => -v) as never as V;
		return (thin ? [look, back] : [look]).flatMap((look) => {
			const there = about(at, look);
			return (over(there) ?? 0) > APART
				? [{ at, look, color: there[0]!.color }]
				: [];
		});
	});
}

/** At how many of these places it is not over it any more, by so many metres at the least. */
export function sunken(
	layers: readonly Sample[],
	faces: readonly Face[],
	long: number,
	near: number,
	least: number,
) {
	if (!layers.length) return 0;
	const { about } = found(faces, long, near);
	return layers.filter(
		// (At its edge there may be nothing left of one of the two.)
		({ at, look, color }) => (over(about(at, look), color) ?? least) < least,
	).length;
}
