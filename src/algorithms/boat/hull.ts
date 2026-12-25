/** The hull of a boat as a shell: its outer side, its inner one down to the floor that one stands on, and the boards at its ends. */
import type { Solid } from "../solid";
import { clamp, cross, mix, sub, unit, type V } from "../vector";
import type { BoatKind } from "./index";
import { ribAt, skinAt } from "./index";

/** Its boards are so thick. */
export const WALL = 0.035;
/** So many ribs from its stern to its bow, and so many places up each side of one. */
const [RIBS, UPS] = [18, 7] as const;

/** Where a place on its rib is along it: the bow leans forward, and the stern a little back. */
function alongAt({ long }: BoatKind, t: number, up: number) {
	const [aft, fore] = [clamp((0.45 - t) / 0.45), clamp((t - 0.45) / 0.55)];
	return (
		(t - 0.5) * long -
		0.13 * long * fore ** 3 * (1 - up) +
		0.05 * long * aft ** 3 * (1 - up)
	);
}
/** A place on its outer side: `t` along it, `s` from its keel, 0, to its rim at -x or at +x. */
export function sideAt(own: BoatKind, t: number, s: number): V {
	const up = Math.abs(s);
	const { out, high } = skinAt(own, t, up);
	return [Math.sign(s) * out, high, alongAt(own, t, up)];
}
/** Its rim there, a little in from the outer side. */
export function rimAt(own: BoatKind, t: number, side: number): V {
	const { half, top } = ribAt(own, t);
	return [side * Math.max(0.004, half - WALL / 2), top, alongAt(own, t, 1)];
}
/** How high its floor is, inside. */
export const floorOf = ({ draught, side }: BoatKind) =>
	Math.min(draught * 0.75, draught + side - 0.3);
/** How far to either side there is room inside at a height, `t` along it. */
export function roomAt(own: BoatKind, t: number, high: number) {
	let [low, top] = [0, 1];
	for (let i = 0; i < 12; i++) {
		const up = (low + top) / 2;
		if (skinAt(own, t, up).high < high) low = up;
		else top = up;
	}
	return Math.max(0.01, skinAt(own, t, top).out - WALL);
}

/** Rows of places, each joined to the next, that look to the left of the way along them as seen from outside. */
function net(out: Solid, rows: readonly (readonly V[])[], look: 1 | -1) {
	const first = out.position.length / 3;
	const wide = rows[0]!.length;
	const at = (i: number, k: number) =>
		rows[Math.min(rows.length - 1, Math.max(0, i))]![
			Math.min(wide - 1, Math.max(0, k))
		]!;
	for (let i = 0; i < rows.length; i++)
		for (let k = 0; k < wide; k++) {
			const n = unit(
				cross(sub(at(i + 1, k), at(i - 1, k)), sub(at(i, k + 1), at(i, k - 1))),
			);
			out.position.push(...at(i, k));
			out.normal.push(...n.map((v) => v * look));
		}
	for (let i = 1; i < rows.length; i++)
		for (let k = 1; k < wide; k++) {
			const d = first + i * wide + k;
			const four = [d - wide - 1, d - 1, d, d - wide] as const;
			const [a, b, c, e] =
				look > 0 ? four : [four[0], four[3], four[2], four[1]];
			out.index.push(a, b, c, a, c, e);
		}
}
/** A flat face over a rib, which looks along z: its places go round to the left as seen from there. */
function ended(out: Solid, places: readonly V[], look: 1 | -1) {
	const first = out.position.length / 3;
	for (const p of places) {
		out.position.push(...p);
		out.normal.push(0, 0, look);
	}
	for (let k = 2; k < places.length; k++)
		out.index.push(first, first + k - 1, first + k);
}

export function hull(own: BoatKind, outer: Solid, inner: Solid) {
	const ts = Array.from({ length: RIBS + 1 }, (_, i) => i / RIBS);
	const ups = Array.from({ length: 2 * UPS + 1 }, (_, k) => k / UPS - 1);
	const rib = (t: number) => ups.map((s) => sideAt(own, t, s));
	net(outer, ts.map(rib), -1);
	ended(outer, rib(0).toReversed(), -1);
	ended(outer, rib(1), 1);
	// Inside: from the rim down to the floor, over that, and up again.
	const floor = floorOf(own);
	const [aft, fore] = [0.012, 0.96];
	const within = (t: number): V[] => {
		const { half, top, keel } = ribAt(own, t);
		const low = Math.max(floor, keel + WALL);
		// (The sides are flat from place to place: a little less far out than they are reckoned.)
		const wide = Math.min(
			0.92 * roomAt(own, t, low),
			Math.max(0.01, half - WALL),
		);
		const z = (up: number) => alongAt(own, t, up);
		const deep = clamp((low - keel) / Math.max(0.01, top - keel));
		return [-1, -0.99, -0.5, 0, 0.5, 0.99, 1].map((s): V => {
			const side = Math.sign(s);
			return Math.abs(s) === 1
				? [side * Math.max(0.005, half - WALL), top, z(1)]
				: [(s / 0.99) * wide, low, z(deep)];
		});
	};
	const rows = ts.map((t) => within(mix(aft, fore, t)));
	for (let k = 0; k < 6; k++)
		net(
			inner,
			rows.map((row) => row.slice(k, k + 2)),
			1,
		);
	ended(inner, rows[0]!, 1);
	ended(inner, rows.at(-1)!.toReversed(), -1);
}
