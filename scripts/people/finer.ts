/**
 * The head with more corners where it is round: what is kept of it is coarse enough to be seen along the
 * jaw and the crown as a row of straight pieces. An edge whose ends look different ways is halved, and the
 * new corner is put where the skin bows out between them.
 */
import type { Model } from "./model";
import { facing } from "./piece";

/** Edges shorter than this are not seen, in metres; and how far apart two ends look, as a cosine. */
const least = 0.005;
const level = Math.cos((8 * Math.PI) / 180);
const rounds = 2;

/** Whether a corner may have new ones beside it: lids, lips, ears and the nose's holes are fine as they are. */
function open({ at, zones, gaze }: Model, v: number) {
	const [x, y, z] = [0, 1, 2].map((k) => at[v * 3 + k]! * 1000) as [
		number,
		number,
		number,
	];
	if (gaze[v * 3 + 2] || zones[v * 3 + 1]! > 25 || zones[v * 3 + 2]! > 25)
		return false;
	// The lids, the nose and the mouth.
	const eye = Math.hypot((Math.abs(x) - 32) / 27, (y - 1606) / 20) < 1;
	const middle = Math.abs(x) < 34 && y > 1508 && y < 1622;
	// The neck folds where it is bent: what is added there would fold too.
	const neck = y < (z < 84 ? 1500 : 1482);
	return !(z > 60 && (eye || middle)) && !neck;
}

/** Four bones out of the eight that two corners hang on. */
function held(model: Model, a: number, b: number) {
	const much = new Map<number, number>();
	for (const v of [a, b])
		for (let k = 0; k < 4; k++) {
			const bone = model.bones.of[v * 4 + k]!;
			much.set(
				bone,
				(much.get(bone) ?? 0) + model.bones.hold[v * 4 + k]! / 510,
			);
		}
	const most = [...much]
		.filter(([, w]) => w > 0)
		.sort((p, q) => q[1] - p[1])
		.slice(0, 4);
	const all = most.reduce((sum, [, w]) => sum + w, 0);
	const hold = most.map(([, w]) => Math.round((w / all) * 255));
	hold[0]! += 255 - hold.reduce((sum, w) => sum + w, 0);
	return { of: most.map(([bone]) => bone), hold };
}

function once(model: Model): Model {
	const { head, corners, at, same } = model;
	const skin = model.parts.skin;
	const normal = facing(at, [...skin, ...model.parts.eye], same);
	const may = Array.from({ length: head }, (_, v) => open(model, v));
	const dot = (p: ArrayLike<number>, a: number, q: ArrayLike<number>, b = 0) =>
		p[a]! * q[b]! + p[a + 1]! * q[b + 1]! + p[a + 2]! * q[b + 2]!;
	const halves: [a: number, b: number][] = [];
	const found = new Map<number, number>();
	/** The new corner on an edge, if it gets one, counted from 0. */
	const half = (a: number, b: number) => {
		if (a >= head || b >= head || !may[a] || !may[b]) return -1;
		const [p, q] = a < b ? [a, b] : [b, a];
		const key = p * corners + q;
		const known = found.get(key);
		if (known !== undefined) return known;
		const far = Math.hypot(
			...[0, 1, 2].map((k) => at[p * 3 + k]! - at[q * 3 + k]!),
		);
		const parted = far > least && dot(normal, p * 3, normal, q * 3) < level;
		found.set(key, parted ? halves.length : -1);
		if (parted) halves.push([p, q]);
		return found.get(key)!;
	};
	const faces: number[] = [];
	for (let i = 0; i < skin.length; i += 3) {
		const own = [skin[i]!, skin[i + 1]!, skin[i + 2]!];
		const cut = own.map((v, k) => half(v, own[(k + 1) % 3]!));
		const many = cut.filter((n) => n >= 0).length;
		// The corners of the body come after those of the head, old and new.
		const old = (k: number) => own[k % 3]!;
		const mid = (k: number) => -1 - cut[k % 3]!;
		if (!many) faces.push(...own);
		else if (many === 3) {
			faces.push(old(0), mid(0), mid(2), mid(0), old(1), mid(1));
			faces.push(mid(2), mid(1), old(2), mid(0), mid(1), mid(2));
		} else if (many === 1) {
			const k = cut.findIndex((n) => n >= 0);
			faces.push(old(k), mid(k), old(k + 2), mid(k), old(k + 1), old(k + 2));
		} else {
			// The edge that stays whole is from k to k + 1.
			const k = cut.findIndex((n) => n < 0);
			faces.push(mid(k + 1), old(k + 2), mid(k + 2));
			faces.push(
				old(k),
				old(k + 1),
				mid(k + 1),
				old(k),
				mid(k + 1),
				mid(k + 2),
			);
		}
	}
	const more = halves.length;
	const total = corners + more;
	const moved = (v: number) => (v < 0 ? head - 1 - v : v < head ? v : v + more);
	/** A list with `wide` numbers to a corner, the new ones between those of the head and of the body. */
	const spread = <T extends Float32Array | Int8Array | Uint8Array>(
		list: T,
		wide: number,
		from = 0,
		own = corners,
		out = new (list.constructor as new (n: number) => T)((own + more) * wide),
		to = 0,
	) => {
		out.set(list.subarray(from, from + head * wide), to);
		out.set(
			list.subarray(from + head * wide, from + own * wide),
			to + (head + more) * wide,
		);
		const whole = !(list instanceof Float32Array);
		halves.forEach(([a, b], n) => {
			for (let k = 0; k < wide; k++) {
				const mean =
					(list[from + a * wide + k]! + list[from + b * wide + k]!) / 2;
				out[to + (head + n) * wide + k] = whole ? Math.round(mean) : mean;
			}
		});
		return out;
	};
	const ways = <W extends Model["face"]>(of: W): W => {
		const wide = of.corners * 3;
		const by = new Int8Array(of.count * (of.corners + more) * 3);
		for (let w = 0; w < of.count; w++)
			spread(of.by, 3, w * wide, of.corners, by, w * (wide + more * 3));
		return { ...of, corners: of.corners + more, by };
	};
	const places = spread(at, 3);
	halves.forEach(([a, b], n) => {
		// Each end would go on in its own plane: between the two the skin bows out.
		const way = [0, 1, 2].map((k) => at[b * 3 + k]! - at[a * 3 + k]!);
		const [out, back] = [dot(normal, a * 3, way), dot(normal, b * 3, way)];
		for (let k = 0; k < 3; k++)
			places[(head + n) * 3 + k]! +=
				(back * normal[b * 3 + k]! - out * normal[a * 3 + k]!) / 8;
	});
	const twins = new Uint16Array(total);
	for (let v = 0; v < corners; v++) twins[moved(v)] = moved(same[v]!);
	const first = new Map<number, number>();
	halves.forEach(([a, b], n) => {
		const [p, q] = [same[a]!, same[b]!].sort((i, j) => i - j) as [
			number,
			number,
		];
		const key = p * corners + q;
		if (!first.has(key)) first.set(key, head + n);
		twins[head + n] = first.get(key)!;
	});
	const of = spread(model.bones.of, 4);
	const hold = spread(model.bones.hold, 4);
	halves.forEach(([a, b], n) => {
		const own = held(model, a, b);
		for (let k = 0; k < 4; k++) {
			of[(head + n) * 4 + k] = own.of[k] ?? 0;
			hold[(head + n) * 4 + k] = own.hold[k] ?? 0;
		}
	});
	return {
		...model,
		corners: total,
		head: head + more,
		at: places,
		uv: spread(model.uv, 2),
		same: twins,
		parts: {
			skin: Uint16Array.from(faces, moved),
			eye: model.parts.eye.map(moved),
		},
		gaze: spread(model.gaze, 3, 0, model.gaze.length / 3),
		zones: spread(model.zones, 3, 0, model.zones.length / 3),
		face: ways(model.face),
		body: ways(model.body),
		moods: ways(model.moods),
		bones: { ...model.bones, of, hold },
	};
}

export const finer = (model: Model) => {
	let now = model;
	for (let k = 0; k < rounds; k++) now = once(now);
	return now;
};
