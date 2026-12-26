/** Whether what holds a roof up leaves room for something that hangs under it. */
import { built, frame } from "../house/pieces";
import type { V } from "../vector";
import { borne } from "./bears";
import type { Shed } from "./shed";

export type Box = readonly [from: V, to: V];

/** What is left of a flat shape on one side of a wall across an axis. */
function cut(all: readonly V[], axis: 0 | 1 | 2, wall: number, side: 1 | -1) {
	const out: V[] = [];
	for (const [k, a] of all.entries()) {
		const b = all[(k + 1) % all.length]!;
		const [p, q] = [(a[axis] - wall) * side, (b[axis] - wall) * side];
		if (p >= 0) out.push(a);
		if (p < 0 === q < 0) continue;
		const t = p / (p - q);
		out.push([
			a[0] + (b[0] - a[0]) * t,
			a[1] + (b[1] - a[1]) * t,
			a[2] + (b[2] - a[2]) * t,
		]);
	}
	return out;
}
type Three = readonly [V, V, V];
/** Tells of a box, whose heights count from the floor, whether nothing that bears these roofs goes through it. */
export function clearUnder(sheds: readonly Shed[]) {
	const out = built();
	for (const shed of sheds) borne(out, frame([0, 0, 0]), shed);
	const { position, index } = out;
	const at = (k: number): V => {
		const it = index[k]! * 3;
		return [position[it]!, position[it + 1]!, position[it + 2]!];
	};
	/** What there is in each metre along the platform. */
	const metres = new Map<number, Three[]>();
	for (let i = 0; i < index.length; i += 3) {
		const three: Three = [at(i), at(i + 1), at(i + 2)];
		const xs = three.map(([x]) => x);
		const last = Math.floor(Math.max(...xs));
		for (let x = Math.floor(Math.min(...xs)); x <= last; x++) {
			const own = metres.get(x);
			if (own) own.push(three);
			else metres.set(x, [three]);
		}
	}
	const meets = ([a, b, c]: Three, [from, to]: Box) => {
		for (const k of [0, 1, 2] as const)
			if (
				Math.max(a[k], b[k], c[k]) < from[k] ||
				Math.min(a[k], b[k], c[k]) > to[k]
			)
				return false;
		let left: readonly V[] = [a, b, c];
		for (const k of [0, 1, 2] as const)
			left = cut(cut(left, k, from[k], 1), k, to[k], -1);
		return left.length > 0;
	};
	return (box: Box) => {
		for (let x = Math.floor(box[0][0]); x <= box[1][0]; x++)
			if (metres.get(x)?.some((it) => meets(it, box))) return false;
		return true;
	};
}
