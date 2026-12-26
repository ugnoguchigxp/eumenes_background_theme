import type { MadeAnimal } from "./animal";
import type { FamilyModel } from "./model";

type Region = {
	offset: number;
	neighbours: number[];
	amount: number;
	spread: number;
};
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
		amount[same[v]!] = Math.max(0, Math.min(1, (0.51 - anat[v * 5 + 2]!) * 7));
	}
	const spread = new Float32Array(f.corners);
	for (let v = 0; v < same.length; v++) {
		const p = anat[v * 5 + 3]!;
		const t = anat[v * 5 + 2]!;
		if (p >= 4 && p <= 7 && t < 0.54)
			spread[same[v]!] =
				(p < 6 ? 0.043 : 0.036) *
				Math.sign(f.at[v * 3]!) *
				Math.sin((Math.PI * t) / 0.54) ** 2;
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
	for (let pass = 0; pass < 6; pass++) {
		const before = amount.slice();
		for (const [a, list] of links) {
			for (const b of list)
				amount[a] = Math.max(amount[a]!, 0.74 * before[b / 3]!);
		}
	}
	const nodes: Region[] = [];
	for (const [v, neighbours] of links) {
		if (!amount[v]) continue;
		// Leave the centre of the breastbone and the sole of the
		// crouch fixed. Both serve as ground references.
		const lateral = Math.min(1, Math.abs(f.at[v * 3]!) / 0.086);
		nodes.push({
			offset: v * 3,
			neighbours,
			amount: amount[v]! * lateral,
			spread: spread[v]!,
		});
	}
	cache.set(f, nodes);
	return nodes;
}

export function softenJoints(
	f: FamilyModel,
	positions: Float32Array,
	strength: number,
	height = 0,
) {
	if (strength < 0.01) return;
	const region = muscles(f);
	// A bent limb slides around the chest, leaving room for the tucked
	// elbow and knee. No lateral offset at the socket, paw or in rest space.
	if (height)
		for (const node of region)
			positions[node.offset]! += node.spread * height * strength;
	const next = new Float32Array(positions.length);
	// A bend that almost doubles back has a much larger displacement
	// from its ring centre than an ordinary smooth curve. Measure it in
	// local edge lengths so the same filter works at every body size.
	for (let n = 0; n < 38; n++) {
		for (const { offset: i, neighbours, amount } of region) {
			const x = positions[i]!,
				y = positions[i + 1]!,
				z = positions[i + 2]!;
			let dx = 0,
				dy = 0,
				dz = 0,
				sq = 0;
			for (const j of neighbours) {
				const a = positions[j]! - x,
					b = positions[j + 1]! - y,
					c = positions[j + 2]! - z;
				dx += a;
				dy += b;
				dz += c;
				sq += a * a + b * b + c * c;
			}
			const count = neighbours.length;
			const bend = (dx * dx + dy * dy + dz * dz) / (count * sq + 1e-16);
			const w =
				((0.16 + (0.71 * bend) / (0.011 + bend)) * amount * strength) / count;
			next[i] = x + dx * w;
			next[i + 1] = y + dy * w;
			next[i + 2] = z + dz * w;
		}
		for (const { offset: i } of region) {
			positions[i] = next[i]!;
			positions[i + 1] = next[i + 1]!;
			positions[i + 2] = next[i + 2]!;
		}
	}
	for (let v = 0; v < f.corners; v++) {
		const root = f.same[v]!;
		if (v !== root)
			for (let k = 0; k < 3; k++)
				positions[3 * v + k] = positions[3 * root + k]!;
	}
}

/** When resting, press long hair against the floor before measuring
 * the support height. A folded elbow must not lift the other three feet. */
export function settleSkin(
	family: FamilyModel,
	animal: MadeAnimal,
	posed: Float32Array,
	offsetY: number,
	strength = 1,
) {
	softenJoints(family, posed, strength, animal.shoulderHeight);
	if (animal.settled.coat.kind !== "long" || strength < 0.01) return;
	for (let i = 1; i < posed.length; i += 3)
		posed[i] = Math.max(posed[i]!, -offsetY);
}
