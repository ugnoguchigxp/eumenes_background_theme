/**
 * Which shapes of a thing may share one list of corners. A reader takes a shape to be as large as its list says, so
 * with one list for all, a knob would count as large as the cupboard, and a viewer, or what leaves out the unseen,
 * would take the thing for much more than it is. Every list costs some 200 bytes: there are as few as will do.
 */
import { Box3, Matrix4, Quaternion, Vector3 } from "three";
import type { Place, Raw } from "./pack";

/** How much larger than it is a thing may seem, across its corners. */
const LOOSE = 1.15;

const matrixOf = ({ at, turn, scale }: Place) =>
	new Matrix4().compose(
		new Vector3().fromArray(at),
		new Quaternion().fromArray(turn),
		new Vector3().fromArray(scale),
	);

export function groupsOf(raw: Raw): string[][] {
	const byId = new Map(raw.nodes.map((node) => [node.id, node]));
	const world = (id: string | null): Matrix4 => {
		const node = id === null ? undefined : byId.get(id);
		if (!node) return new Matrix4();
		const own = node.places ? new Matrix4() : matrixOf(node as Place);
		return own.premultiply(world(node.parent));
	};
	const boxes = new Map<string, Box3>();
	const stands = new Map<string, Matrix4[]>();
	const real = new Box3();
	const corner = new Vector3();
	for (const { id, shape, places } of raw.nodes) {
		if (shape === null) continue;
		const at = places
			? places.map((place) => matrixOf(place).premultiply(world(id)))
			: [world(id)];
		stands.set(shape, [...(stands.get(shape) ?? []), ...at]);
		const box = boxes.get(shape) ?? new Box3();
		boxes.set(shape, box);
		for (const { position } of Object.values(raw.shapes[shape]!))
			for (let i = 0; i < position.length; i += 3) {
				box.expandByPoint(corner.fromArray(position, i));
				for (const one of at)
					real.expandByPoint(corner.fromArray(position, i).applyMatrix4(one));
			}
	}
	const across = (box: Box3) => box.getSize(corner).length();
	const seems = (groups: string[][]) => {
		const all = new Box3();
		for (const group of groups) {
			const box = new Box3();
			for (const shape of group) box.union(boxes.get(shape)!);
			for (const shape of group)
				for (const at of stands.get(shape)!)
					all.union(box.clone().applyMatrix4(at));
		}
		return across(all);
	};
	let groups = Object.keys(raw.shapes).map((shape) => [shape]);
	const most = Math.max(across(real) * LOOSE, seems(groups) * 1.001);
	for (;;) {
		let best: string[][] | undefined;
		let least = most;
		for (let a = 0; a < groups.length; a++)
			for (let b = a + 1; b < groups.length; b++) {
				const joined = groups.flatMap((group, i) =>
					i === b ? [] : [i === a ? [...group, ...groups[b]!] : group],
				);
				const now = seems(joined);
				if (now <= least && (!best || now < least)) {
					least = now;
					best = joined;
				}
			}
		if (!best) return groups;
		groups = best;
	}
}
