/** Stops a plan that no room can be built from: one may have been written by hand. */
import { within } from "../limits";
import {
	doors,
	gates,
	heads,
	lampKinds,
	pillarKinds,
	type RoomPlan,
	windows,
} from "./kinds";
import { after, crosses, doubled, gap, inside, wallAt } from "./outline";

const known = (what: string, name: string, of: readonly string[]) => {
	if (!of.includes(name))
		throw new RangeError(`${what} is one of ${of.join(", ")}, not ${name}`);
};

export function sound(plan: RoomPlan) {
	const { outline, walls, high, thick, pillars, lamps, ceiling } = plan;
	const n = outline.length;
	within("how many corners a room has", n, 3, 200);
	if (walls.length !== n)
		throw new RangeError(`there are ${n} corners, and ${walls.length} walls`);
	for (const at of outline)
		for (const v of at) within("a corner of the room", v, -20, 20);
	within("how high a room is", high, 1.8, 12);
	within("how thick a wall is", thick, 0.05, 1);
	within("how much a ceiling rises", ceiling.rise, 0, 8);
	if (doubled(outline) <= 0)
		throw new RangeError(
			"the corners go round the wrong way: from the back left to the back right, and on to the front",
		);
	for (const [i, a] of outline.entries()) {
		if (gap(a, after(outline, i)) < 0.05)
			throw new RangeError(`wall ${i + 1} is next to nothing long`);
		for (let k = i + 2; k < n; k++)
			if (crosses(a, after(outline, i), outline[k]!, after(outline, k)))
				throw new RangeError(`walls ${i + 1} and ${k + 1} cross`);
	}
	for (const [i, { openings, away }] of walls.entries()) {
		const { long } = wallAt(plan, i);
		const what = `wall ${i + 1}`;
		if (away && openings.length)
			throw new RangeError(`${what} is away, and has openings`);
		const order = openings.toSorted((a, b) => a.at - b.at);
		for (const [k, o] of order.entries()) {
			known("a head", o.head, heads);
			known(
				`a ${o.is}`,
				o.kind,
				o.is === "gate"
					? gates
					: Object.keys(o.is === "window" ? windows : doors),
			);
			if (o.is === "gate" && (o.head !== "flat" || o.low))
				throw new RangeError(
					`a gate of ${what} is not flat above, or does not begin at the floor`,
				);
			within(`how wide an opening of ${what} is`, o.wide, 0.2, long);
			within(`how high an opening of ${what} begins`, o.low, 0, high - 0.2);
			within(`how high an opening of ${what} is`, o.high, 0.2, high - o.low);
			within(`how far an opening of ${what} stands open`, o.open ?? 0, 0, 1);
			within(
				`where an opening of ${what} is`,
				o.at,
				o.wide / 2 - 1e-6,
				long - o.wide / 2 + 1e-6,
			);
			const next = order[k + 1];
			if (next && next.at - next.wide / 2 < o.at + o.wide / 2)
				throw new RangeError(`two openings of ${what} are in one place`);
		}
	}
	for (const { at, wide, kind } of pillars) {
		known("a pillar", kind, pillarKinds);
		within("how thick a pillar is", wide, 0.05, 2);
		if (!inside(outline, at))
			throw new RangeError(`a pillar stands outside, at ${at.join(", ")}`);
	}
	for (const { at, kind, drop } of lamps) {
		known("a lamp", kind, Object.keys(lampKinds));
		within("how far a lamp hangs down", drop, 0, high);
		if (!inside(outline, at))
			throw new RangeError(`a lamp hangs outside, at ${at.join(", ")}`);
	}
}
