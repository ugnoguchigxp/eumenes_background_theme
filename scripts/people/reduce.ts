/**
 * Makes `people.bin`, what the people maker knows, out of Google's GNM (https://github.com/google/gnm,
 * Apache-2.0): fewer corners, the ways people differ in whole bytes, and the measures worked out.
 *   bun scripts/people/reduce.ts <folder with gnm_body.npz, gnm_head.npz and identity_decoder_model.npz>
 * Needed only when the choice of corners or measures changes. The three files are not kept here.
 */
import { join } from "node:path";
import { MeshoptSimplifier } from "meshoptimizer";
import { packed, readModel, type Row } from "./model";
import { type Place, places, sizes } from "./measures";
import { moods } from "./moods";
import { readNpz } from "./npz";

const folder = process.argv[2];
if (!folder) throw new Error("which folder holds the three GNM files?");
const body = await readNpz(join(folder, "gnm_body.npz"), [
	"template_vertex_positions",
	"template_joint_positions",
	"vertex_identity_basis",
	"joint_identity_basis",
	"joint_names",
	"joint_parent_indices",
	"skinning_weights",
	"triangles",
	"triangle_uvs",
	"vertex_groups",
	"vertex_group_names",
	"skeletal_pca_mapping",
	"mirror_indices",
	"expression_basis",
]);
const T = body("template_vertex_positions").data;
const B = body("vertex_identity_basis").data;
const JT = body("template_joint_positions").data;
const JB = body("joint_identity_basis").data;
const bones = body("joint_names").words;
const W = body("skinning_weights").data;
const F = body("triangles").data;
const FU = body("triangle_uvs").data;
const N = T.length / 3;
const groups = body("vertex_groups").data;
const groupNames = body("vertex_group_names").words;
function group(name: string) {
	const k = groupNames.indexOf(name);
	if (k < 0) throw new Error(`no group ${name}`);
	return (v: number) => groups[k * N + v]! > 0.5;
}
const x = (v: number) => T[v * 3]!;
const y = (v: number) => T[v * 3 + 1]!;
const z = (v: number) => T[v * 3 + 2]!;
/** The bone that holds a corner most. */
const holder = Array.from({ length: N }, (_, v) => {
	let best = 0;
	for (let j = 1; j < bones.length; j++)
		if (W[j * N + v]! > W[best * N + v]!) best = j;
	return bones[best]!;
});

// Which corners stay. A corner is kept or not, and never moved, so every person's shape stays true there.
const skin = group("skin");
const inside = group("mouth_sock");
const eyeIn = group("eye_interiors");
const eyeOut = group("eye_exteriors");
const headGroup = group("head");
const face = group("hockey_mask");
const lids = [group("left_orbital_region"), group("right_orbital_region")];
const lips = [group("upper_lip"), group("lower_lip")];
const { marks, lidRows, balls } = places({ x, y, z, count: N, group });
const pinned = new Set([...Object.values(marks), ...lidRows.flat()]);
const corners: number[] = [];
const uvs: number[] = [];
const seen = new Map<string, number>();
const ends = (t: number, k: number) => {
	const v = F[t * 3 + k]!;
	const u = FU[t * 6 + k * 2]!;
	const w = FU[t * 6 + k * 2 + 1]!;
	const name = `${v},${u.toFixed(6)},${w.toFixed(6)}`;
	let at = seen.get(name);
	if (at === undefined) {
		at = corners.length;
		seen.set(name, at);
		corners.push(v);
		uvs.push(u, w);
	}
	return at;
};
const regions: { name: string; keep: number; has: (v: number) => boolean }[] = [
	{ name: "mouth", keep: 0.2, has: inside },
	{ name: "face", keep: 0.55, has: (v) => face(v) },
	{ name: "head", keep: 0.3, has: (v) => headGroup(v) },
	{ name: "hands", keep: 0.34, has: (v) => /hand/.test(holder[v]!) },
	{ name: "body", keep: 0.42, has: () => true },
];
const wholes = new Map<string, number[]>();
for (let t = 0; t < F.length / 3; t++) {
	const own = [0, 1, 2].map((k) => F[t * 3 + k]!);
	const name = own.every(eyeIn)
		? "eye"
		: own.every(eyeOut)
			? // Drawn by nobody, but it tells where an eyeball's front is.
				"cornea"
			: own.every((v) => skin(v))
				? regions.find(({ has }) => own.every(has))!.name
				: "";
	if (!name) continue;
	const list = wholes.get(name) ?? [];
	list.push(ends(t, 0), ends(t, 1), ends(t, 2));
	wholes.set(name, list);
}
await MeshoptSimplifier.ready;
const flat = new Float32Array(corners.flatMap((v) => [x(v), y(v), z(v)]));
const lock = new Uint8Array(
	corners.map((v) =>
		pinned.has(v) ||
		lids.some((has) => has(v)) ||
		lips.some((has) => has(v)) ||
		eyeIn(v) ||
		eyeOut(v)
			? 1
			: 0,
	),
);
const fewer = new Map<string, Uint32Array>();
for (const [name, list] of wholes) {
	const keep = regions.find((r) => r.name === name)?.keep;
	const whole = new Uint32Array(list);
	fewer.set(
		name,
		keep === undefined || keep === 1
			? whole
			: MeshoptSimplifier.simplifyWithAttributes(
					whole,
					flat,
					3,
					new Float32Array(uvs),
					2,
					[0.3, 0.3],
					lock,
					Math.floor((whole.length * keep) / 3) * 3,
					0.02,
					["LockBorder"],
				)[0],
	);
	console.log(name, whole.length / 3, "->", fewer.get(name)!.length / 3);
}
/** The head and the eyes first, then the rest. */
const isHead = (v: number) => headGroup(v) || eyeIn(v) || eyeOut(v);
const used = [...new Set([...fewer.values()].flatMap((a) => [...a]))].sort(
	(a, b) => Number(isHead(corners[b]!)) - Number(isHead(corners[a]!)) || a - b,
);
const place = new Map(used.map((at, i) => [at, i]));
const kept = used.map((at) => corners[at]!);
const head = kept.filter(isHead).length;
const renamed = (names: string[], fits: (v: number) => boolean = () => true) =>
	new Uint16Array(
		names.flatMap((name) => {
			const list = [...fewer.get(name)!];
			const out: number[] = [];
			for (let i = 0; i < list.length; i += 3) {
				const three = list.slice(i, i + 3);
				if (three.every((at) => fits(corners[at]!)))
					out.push(...three.map((at) => place.get(at)!));
			}
			return out;
		}),
	);
const first = new Map<number, number>();
kept.forEach((v, i) => {
	if (!first.has(v)) first.set(v, i);
});
const at = (v: number) => {
	const i = first.get(v);
	if (i === undefined) throw new Error(`corner ${v} was dropped`);
	return i;
};
console.log("corners", N, "->", kept.length, "of which the head", head);

// The bones that hold each corner, four at most.
const of = new Uint8Array(kept.length * 4);
const hold = new Uint8Array(kept.length * 4);
kept.forEach((v, i) => {
	const best = bones
		.map((_, j) => [j, W[j * N + v]!] as const)
		.sort((a, b) => b[1] - a[1])
		.slice(0, 4);
	const sum = best.reduce((a, [, w]) => a + w, 0);
	const whole = best.map(([, w]) => Math.round((w / sum) * 255));
	whole[0]! += 255 - whole.reduce((a, b) => a + b, 0);
	best.forEach(([j], k) => {
		of[i * 4 + k] = j;
		hold[i * 4 + k] = whole[k]!;
	});
});

// The ways people differ. The bones' lengths go together as they do in people.
const P = body("skeletal_pca_mapping").data;
const wide = B.length / 352;
const way = (k: number) => B.subarray(k * wide, (k + 1) * wide);
const joints = bones.length * 3;
const jway = (k: number) => JB.subarray(k * joints, (k + 1) * joints);
const mixed = (row: number, of: (k: number) => Float32Array, size: number) => {
	const out = new Float32Array(size);
	for (let k = 0; k < 61; k++) {
		const much = P[row * 61 + k]!;
		if (!much) continue;
		const own = of(k);
		for (let i = 0; i < size; i++) out[i]! += much * own[i]!;
	}
	return out;
};
const power = (a: Float32Array) =>
	kept.reduce(
		(sum, v) => sum + a[v * 3]! ** 2 + a[v * 3 + 1]! ** 2 + a[v * 3 + 2]! ** 2,
		0,
	);
const all = [
	...Array.from({ length: 61 }, (_, k) => ({
		by: mixed(k, way, wide),
		bone: mixed(k, jway, joints),
	})),
	...Array.from({ length: 100 }, (_, k) => ({
		by: way(61 + k),
		bone: jway(61 + k),
	})),
];
const strength = all.map(({ by }) => power(by));
const total = strength.reduce((a, b) => a + b, 0);
const chosen = all
	.map((it, k) => ({ ...it, much: strength[k]! }))
	.sort((a, b) => b.much - a.much)
	.slice(0, 72);
console.log(
	"body ways 161 ->",
	chosen.length,
	`hold ${((100 * chosen.reduce((a, { much }) => a + much, 0)) / total).toFixed(2)} % of the differences`,
);
const mirror = body("mirror_indices").data;
// People's faces are lopsided; drawn ones may be so by a seventh of that.
const faces = Array.from({ length: 100 }, (_, k) => {
	const own = way(161 + k);
	return own.map((n, i) => {
		const other = own[mirror[Math.floor(i / 3)]! * 3 + (i % 3)]!;
		return 0.575 * n + 0.425 * (i % 3 ? other : -other);
	});
});
/** Takes away from what a way does to the corners what its bones carry them along. */
const beyond = (much: Float32Array, bone: Float32Array) =>
	much.map((n, i) => {
		const v = Math.floor(i / 3);
		let left = n;
		for (let k = 0; k < 4; k++)
			left -= (hold[v * 4 + k]! / 255) * bone[of[v * 4 + k]! * 3 + (i % 3)]!;
		return left;
	});
/** The ways of the body carry each eye with its lids along as one: 1 at the eye, 0 away from it. */
const byEye = [1, -1].map((g) => {
	const own = balls[g > 0 ? 0 : 1]!;
	const all = kept.filter((v) => own.has(v));
	const c = [x, y, z].map(
		(at) => all.reduce((a, v) => a + at(v), 0) / all.length,
	);
	return kept.map((v) => {
		if (x(v) * g <= 0) return 0;
		const far = Math.hypot(x(v) - c[0]!, y(v) - c[1]!, z(v) - c[2]!);
		const t = Math.min(1, Math.max(0, (far - 0.019) / 0.017));
		return 1 - t * t * (3 - 2 * t);
	});
});
const asOne = (much: Float32Array) => {
	for (const hold of byEye) {
		const inside = hold.flatMap((w, i) => (w === 1 ? [i] : []));
		const middle = [0, 1, 2].map(
			(k) => inside.reduce((a, i) => a + much[i * 3 + k]!, 0) / inside.length,
		);
		hold.forEach((w, i) => {
			for (let k = 0; k < 3; k++)
				much[i * 3 + k]! += (middle[k]! - much[i * 3 + k]!) * w;
		});
	}
	return much;
};
function ways(
	list: { by: Float32Array; bone?: Float32Array }[],
	count: number,
) {
	const step = new Float32Array(list.length);
	const by = new Int8Array(list.length * count * 3);
	let worst = 0;
	list.forEach((own, k) => {
		const whole = Float32Array.from(
			{ length: count * 3 },
			(_, i) => own.by[kept[Math.floor(i / 3)]! * 3 + (i % 3)]!,
		);
		const much = own.bone ? beyond(asOne(whole), own.bone) : whole;
		const most = much.reduce((a, n) => Math.max(a, Math.abs(n)), 1e-9);
		step[k] = most / 127;
		worst = Math.max(worst, step[k]! / 2);
		much.forEach((n, i) => {
			by[k * count * 3 + i] = Math.round(n / step[k]!);
		});
	});
	console.log("rounded by at most", (worst * 1000).toFixed(4), "mm a way");
	return { count: list.length, corners: count, step, by };
}
let outside = 0;
for (const own of faces)
	for (let i = head; i < kept.length; i++)
		outside = Math.max(outside, Math.abs(own[kept[i]! * 3 + 1]!));
console.log(
	"the face's ways move the rest by at most",
	(outside * 1000).toFixed(3),
	"mm",
);

/** A measure's rows: how each number changes it, in spreads. */
const rows = (
	of: (by: Float32Array, bone: Float32Array) => number,
	list: { by: Float32Array; bone: Float32Array }[],
	name: string,
): Row => {
	const by = new Float32Array(list.map((own) => of(own.by, own.bone)));
	const spread = Math.hypot(...by);
	return { name, spread, by: by.map((n) => n / spread) };
};
const { faceSizes, bodySizes } = sizes({
	x,
	y,
	z,
	count: N,
	group,
	holder,
	marks,
	joint: (name: string, axis: number) =>
		JT[bones.indexOf(name) * 3 + axis] ?? Number.NaN,
	bone: (name: string) => bones.indexOf(name),
} satisfies Place);
const none = new Float32Array(joints);
const measures = {
	face: Object.entries(faceSizes).map(([name, of]) =>
		rows(
			of,
			faces.map((by) => ({ by, bone: none })),
			name,
		),
	),
	body: Object.entries(bodySizes).map(([name, of]) => rows(of, chosen, name)),
};

// The middling faces of the two sexes and four origins, from the model that makes heads to order.
const headModel = await readNpz(join(folder, "gnm_head.npz"), [
	"template_vertex_positions",
	"vertex_identity_basis",
]);
const decoder = await readNpz(
	join(folder, "identity_decoder_model.npz"),
	[0, 1, 2, 3, 4].flatMap((i) => [`kernel_${i}`, `bias_${i}`]),
);
const H = headModel("template_vertex_positions").data;
const HB = headModel("vertex_identity_basis").data;
const crown = (a: Float32Array) => {
	let best = 1;
	for (let i = 1; i < a.length; i += 3) if (a[i]! > a[best]!) best = i;
	return [a[best - 1]!, a[best]!, a[best + 1]!];
};
const shift = crown(T).map((n, k) => n - crown(H)[k]!);
shift[0] = 0;
const cell = 0.004;
const grid = new Map<string, number[]>();
const box = (a: number[]) => a.map((n) => Math.floor(n / cell));
for (let v = 0; v < H.length / 3; v++) {
	const name = box([0, 1, 2].map((k) => H[v * 3 + k]! + shift[k]!)).join();
	grid.set(name, [...(grid.get(name) ?? []), v]);
}
const pairs: [ours: number, theirs: number][] = [];
let gap = 0;
for (const v of new Set(kept)) {
	if (!face(v)) continue;
	const [i, j, k] = box([x(v), y(v), z(v)]) as [number, number, number];
	let best = -1;
	let near = 0.0015;
	for (let a = -1; a < 2; a++)
		for (let b = -1; b < 2; b++)
			for (let c = -1; c < 2; c++)
				for (const w of grid.get([i + a, j + b, k + c].join()) ?? []) {
					const d = Math.hypot(
						H[w * 3]! + shift[0]! - x(v),
						H[w * 3 + 1]! + shift[1]! - y(v),
						H[w * 3 + 2]! + shift[2]! - z(v),
					);
					if (d < near) {
						near = d;
						best = w;
					}
				}
	if (best < 0) continue;
	gap = Math.max(gap, near);
	pairs.push([v, best]);
}
console.log(
	"face corners the two models share",
	pairs.length,
	"apart by at most",
	(gap * 1000).toFixed(2),
	"mm",
);
/** Solves A·x = b for many b at once; A is square, symmetrical and positive. */
function solved(A: Float64Array, n: number, b: Float64Array, m: number) {
	const a = A.slice();
	const out = b.slice();
	for (let i = 0; i < n; i++) {
		const d = a[i * n + i]!;
		for (let r = i + 1; r < n; r++) {
			const f = a[r * n + i]! / d;
			if (!f) continue;
			for (let c = i; c < n; c++) a[r * n + c]! -= f * a[i * n + c]!;
			for (let c = 0; c < m; c++) out[r * m + c]! -= f * out[i * m + c]!;
		}
	}
	for (let i = n - 1; i >= 0; i--)
		for (let c = 0; c < m; c++) {
			let s = out[i * m + c]!;
			for (let k = i + 1; k < n; k++) s -= a[i * n + k]! * out[k * m + c]!;
			out[i * m + c] = s / a[i * n + i]!;
		}
	return out;
}
// Their head's 170 numbers in our 100: the nearest face, wherever it stands and however big it is.
const free = 104;
const columns = (row: number, axis: number) => {
	const [v] = pairs[row]!;
	return [
		...faces.map((own) => own[v * 3 + axis]!),
		...[0, 1, 2].map((k) => (k === axis ? 0.01 : 0)),
		(T[v * 3 + axis]! - [0, 1.6, 0.05][axis]!) * 0.1,
	];
};
const AA = new Float64Array(free * free);
const AB = new Float64Array(free * 170);
const theirs = HB.length / 253;
for (let p = 0; p < pairs.length; p++)
	for (let axis = 0; axis < 3; axis++) {
		const own = columns(p, axis);
		const w = pairs[p]![1];
		for (let i = 0; i < free; i++) {
			for (let k = 0; k < free; k++) AA[i * free + k]! += own[i]! * own[k]!;
			for (let k = 0; k < 170; k++)
				AB[i * 170 + k]! += own[i]! * HB[k * theirs + w * 3 + axis]!;
		}
	}
for (let i = 0; i < free; i++)
	AA[i * free + i]! += i < 100 ? pairs.length * 3 * 4e-9 : 1e-12;
const across = solved(AA, free, AB, 170);
let state = 20261224;
const even = () => {
	state = (state * 1664525 + 1013904223) >>> 0;
	return (state + 0.5) / 2 ** 32;
};
const bell = () =>
	Math.sqrt(-2 * Math.log(even())) * Math.cos(2 * Math.PI * even());
const layers = [0, 1, 2, 3, 4].map((i) => ({
	kernel: decoder(`kernel_${i}`),
	bias: decoder(`bias_${i}`).data,
}));
function drawn(sex: number, origin: number) {
	let now = new Float32Array(70);
	for (let i = 0; i < 64; i++) now[i] = bell();
	now[64 + sex] = 1;
	now[66 + origin] = 1;
	layers.forEach(({ kernel, bias }, i) => {
		const [from, to] = kernel.shape as [number, number];
		const next = new Float32Array(bias);
		for (let a = 0; a < from; a++)
			if (now[a])
				for (let b = 0; b < to; b++)
					next[b]! += now[a]! * kernel.data[a * to + b]!;
		if (i < 4) for (let b = 0; b < to; b++) next[b] = Math.max(0, next[b]!);
		now = next;
	});
	const out = new Float64Array(100);
	for (let i = 0; i < 100; i++)
		for (let k = 0; k < 170; k++) out[i]! += across[i * 170 + k]! * now[k]!;
	return out;
}
const many = 1500;
const middles: Float32Array[] = [];
const spreadOf = new Float64Array(100 * 100);
for (const sex of [0, 1])
	for (let origin = 0; origin < 4; origin++) {
		const people = Array.from({ length: many }, () => drawn(sex, origin));
		const middle = new Float32Array(100);
		for (const p of people)
			for (let i = 0; i < 100; i++) middle[i]! += p[i]! / many;
		middles.push(middle);
		for (const p of people)
			for (let i = 0; i < 100; i++)
				for (let k = 0; k <= i; k++)
					spreadOf[i * 100 + k]! +=
						((p[i]! - middle[i]!) * (p[k]! - middle[k]!)) / (many * 8);
		console.log(
			sex ? "male" : "female",
			origin,
			"middle",
			Math.hypot(...middle).toFixed(2),
			"one person",
			(people.reduce((a, p) => a + Math.hypot(...p), 0) / many).toFixed(2),
		);
	}
// Their faces vary less than people do; what is missing is made up evenly in every direction.
let own = 0;
for (let i = 0; i < 100; i++) own += spreadOf[i * 100 + i]!;
const missing = Math.max(0, 0.9 - own / 100);
console.log(
	"spread within one kind",
	(own / 100).toFixed(3),
	"made up by",
	missing.toFixed(3),
);
const within = new Float32Array(100 * 100);
for (let i = 0; i < 100; i++)
	for (let k = 0; k <= i; k++) {
		let s = spreadOf[i * 100 + k]! + (i === k ? missing : 0);
		for (let c = 0; c < k; c++)
			s -= within[i * 100 + c]! * within[k * 100 + c]!;
		within[i * 100 + k] =
			i === k ? Math.sqrt(Math.max(s, 1e-9)) : s / within[k * 100 + k]!;
	}
const join4 = (list: Float32Array[]) =>
	new Float32Array(list.flatMap((a) => [...a]));

const gaze = new Float32Array(head * 3);
kept.slice(0, head).forEach((v, i) => {
	const ball = balls.find((b) => b.has(v));
	if (!ball) return;
	gaze[i * 3] = (x(v) - ball.iris[0]!) / ball.radius;
	gaze[i * 3 + 1] = (y(v) - ball.iris[1]!) / ball.radius;
	gaze[i * 3 + 2] = 1;
});
/** The edge of the lips on the whole model, to tell how far each corner is from it. */
const isLip = (v: number) => lips.some((has) => has(v));
const rim: [number, number, number][] = [];
for (let t = 0; t < F.length / 3; t++)
	for (let k = 0; k < 3; k++) {
		const a = F[t * 3 + k]!;
		const b = F[t * 3 + ((k + 1) % 3)]!;
		const c = F[t * 3 + ((k + 2) % 3)]!;
		// An edge of the rim has lips on it, and something else of the face before it.
		if (!isLip(a) || !isLip(b) || isLip(c) || inside(c)) continue;
		for (const f of [0, 0.25, 0.5, 0.75])
			rim.push(
				[x, y, z].map((of) => of(a) + (of(b) - of(a)) * f) as [
					number,
					number,
					number,
				],
			);
	}
const isEar = group("ears");
/** Lips: 128 on their edge, more inside, a step 0.05 mm. Ears and the inside of the mouth: all or nothing. */
const zones = new Uint8Array(
	kept.slice(0, head).flatMap((v) => {
		const far = rim.reduce(
			(least, [a, b, c]) =>
				Math.min(least, Math.hypot(a - x(v), b - y(v), c - z(v))),
			9,
		);
		const lip = 128 + (isLip(v) ? 1 : -1) * Math.min(127, far * 20000);
		return [
			inside(v) && !isLip(v) ? 255 : lip,
			isEar(v) ? 255 : 0,
			inside(v) && !isLip(v) ? 255 : 0,
		];
	}),
);
const whole = moods({
	at: T,
	parts: body("expression_basis").data,
	mirror,
	marks,
	lids: lidRows,
	eyes: [0, 1].map((side) =>
		[0, 1, 2].map(
			(k) => JT[bones.indexOf(side ? "right_eye" : "left_eye") * 3 + k]!,
		),
	) as [number, number, number][],
});
console.log(
	"expressions",
	Object.entries(whole)
		.map(
			([name, by]) =>
				`${name} ${(by.reduce((a, n) => Math.max(a, Math.abs(n)), 0) * 1000).toFixed(1)} mm`,
		)
		.join(", "),
);
const bytes = packed({
	corners: kept.length,
	head,
	at: new Float32Array(kept.flatMap((v) => [x(v), y(v), z(v)])),
	uv: new Float32Array(used.flatMap((a) => [uvs[a * 2]!, 1 - uvs[a * 2 + 1]!])),
	same: new Uint16Array(kept.map(at)),
	parts: {
		skin: renamed(["mouth", "face", "head", "hands", "body"]),
		eye: renamed(["eye"]),
	},
	gaze,
	zones,
	face: ways(
		faces.map((by) => ({ by })),
		head,
	),
	body: ways(chosen, kept.length),
	moods: {
		names: Object.keys(whole),
		...ways(
			Object.values(whole).map((by) => ({ by })),
			head,
		),
	},
	lids: lidRows.map((row) => new Uint16Array(row.map(at))),
	marks: Object.fromEntries(
		Object.entries(marks).map(([name, v]) => [name, at(v)]),
	),
	measures,
	origins: {
		names: ["middleEastern", "asian", "white", "black"],
		female: join4(middles.slice(0, 4)),
		male: join4(middles.slice(4)),
	},
	within,
	bones: {
		names: bones,
		parents: [...body("joint_parent_indices").data],
		at: JT,
		by: join4(chosen.map(({ bone }) => bone)),
		of,
		hold,
	},
});
const out = join(import.meta.dir, "people.bin");
await Bun.write(out, bytes);
console.log(out, (bytes.length / 1e6).toFixed(2), "MB");

// How far people made of this lie from the same people made of the whole model.
const skins = renamed(["face"]);
const faceCorners = [...Array(N).keys()].filter(
	(v) => face(v) && skin(v) && !inside(v),
);
const model = readModel(bytes);
/** For each corner of the whole face, the nearest place on what is left of it. */
const nearest = faceCorners.map((v) => {
	const p = [x(v), y(v), z(v)];
	let best: { i: number; b: number; c: number; far: number } | undefined;
	for (let i = 0; i < skins.length; i += 3) {
		const [a, b, c] = [0, 1, 2].map((k) =>
			[0, 1, 2].map((n) => model.at[skins[i + k]! * 3 + n]!),
		) as [number[], number[], number[]];
		if (Math.abs(a[1]! - p[1]!) > 0.03 || Math.abs(a[0]! - p[0]!) > 0.03)
			continue;
		const u = b.map((n, k) => n - a[k]!);
		const w = c.map((n, k) => n - a[k]!);
		const q = p.map((n, k) => n - a[k]!);
		const dot = (m: number[], n: number[]) =>
			m[0]! * n[0]! + m[1]! * n[1]! + m[2]! * n[2]!;
		const [uu, uw, ww, qu, qw] = [
			dot(u, u),
			dot(u, w),
			dot(w, w),
			dot(q, u),
			dot(q, w),
		];
		const d = uu * ww - uw * uw;
		if (d < 1e-18) continue;
		let f = Math.min(1, Math.max(0, (ww * qu - uw * qw) / d));
		let g = Math.min(1, Math.max(0, (uu * qw - uw * qu) / d));
		if (f + g > 1) {
			const sum = f + g;
			f /= sum;
			g /= sum;
		}
		const far = Math.hypot(...q.map((n, k) => n - u[k]! * f - w[k]! * g));
		if (!best || far < best.far) best = { i, b: f, c: g, far };
	}
	return best;
});
const offs: number[] = [];
let most = 0;
for (let person = 0; person < 24; person++) {
	const c = Float32Array.from({ length: 100 }, bell);
	const place = (v: number, k: number) => {
		let s = T[v * 3 + k]!;
		for (let w = 0; w < 100; w++) s += c[w]! * faces[w]![v * 3 + k]!;
		return s;
	};
	const own = new Float32Array(head * 3);
	for (let i = 0; i < own.length; i++) {
		let s = model.at[i]!;
		for (let w = 0; w < 100; w++)
			s += c[w]! * model.face.step[w]! * model.face.by[w * head * 3 + i]!;
		own[i] = s;
	}
	faceCorners.forEach((v, n) => {
		const on = nearest[n];
		if (!on) return;
		const off = Math.hypot(
			...[0, 1, 2].map((k) => {
				const [a, b, d] = [0, 1, 2].map(
					(t) => own[skins[on.i + t]! * 3 + k]!,
				) as [number, number, number];
				return a + (b - a) * on.b + (d - a) * on.c - place(v, k);
			}),
		);
		offs.push(off);
		most = Math.max(most, off);
	});
}
offs.sort((a, b) => a - b);
console.log(
	"faces lie off by, mm: half of the corners",
	(offs[offs.length >> 1]! * 1000).toFixed(3),
	"99 in 100",
	(offs[Math.floor(offs.length * 0.99)]! * 1000).toFixed(3),
	"at most",
	(most * 1000).toFixed(3),
	"beyond half a millimetre",
	`${((100 * offs.filter((n) => n > 0.0005).length) / offs.length).toFixed(2)} %`,
);
