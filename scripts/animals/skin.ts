import type { FamilyModel } from "./model";

type Region = { offset: number; neighbours: number[]; amount: number };
const cache = new WeakMap<FamilyModel, Region[]>();

/** Small relaxation neighbourhoods along the shoulder and hip openings.
 * Vertex indices are welded across UV cuts, including both sides of each seam. */
function muscles(f: FamilyModel) {
	const cached = cache.get(f);
	if (cached) return cached;
	const {
		same,
		anat,
		parts: { skin },
	} = f;
	const amount = new Float32Array(f.corners);
	for (let v = 0; v < same.length; v++) {
		const p = anat[v * 5 + 3]!;
		if (p < 4 || p > 7) continue;
		amount[same[v]!] = Math.max(0, Math.min(1, (0.4 - anat[v * 5 + 2]!) * 6));
	}
	const links = new Map<number, number[]>();
	for (let i = 0; i < skin.length; i += 3) {
		for (let j = 0; j < 3; j++) {
			const a = same[skin[i + j]!]!,
				b = same[skin[i + ((j + 1) % 3)]!]!;
			if (!links.has(a)) links.set(a, []);
			links.get(a)!.push(3 * b);
		}
	}
	for (let pass = 0; pass < 3; pass++) {
		const before = amount.slice();
		for (const [a, list] of links) {
			for (const b of list)
				amount[a] = Math.max(amount[a]!, 0.65 * before[b / 3]!);
		}
	}
	const nodes: Region[] = [];
	for (const [v, neighbours] of links)
		if (amount[v]! > 0)
			nodes.push({ offset: v * 3, neighbours, amount: amount[v]! });
	cache.set(f, nodes);
	return nodes;
}

export function softenJoints(
	f: FamilyModel,
	positions: Float32Array,
	strength: number,
) {
	if (strength < 0.01) return;
	const region = muscles(f);
	const next = new Float32Array(positions.length);
	for (let n = 0; n < 10; n++) {
		for (const { offset, neighbours, amount } of region) {
			for (let k = 0; k < 3; k++) {
				let sum = 0;
				for (const i of neighbours) sum += positions[i + k]!;
				const x = positions[offset + k]!;
				next[offset + k] =
					x + (sum / neighbours.length - x) * 0.66 * amount * strength;
			}
		}
		for (const { offset } of region) {
			for (let k = 0; k < 3; k++) positions[offset + k] = next[offset + k]!;
		}
	}
	for (let v = 0; v < f.corners; v++) {
		const root = f.same[v]!;
		if (v !== root)
			for (let k = 0; k < 3; k++)
				positions[3 * v + k] = positions[3 * root + k]!;
	}
}
