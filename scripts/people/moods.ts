/**
 * Works out a few whole expressions from GNM's 383 parts of one: each is the likeliest that moves
 * the named corners as told. Only ./reduce.ts needs it.
 */
interface Whole {
	/** The standing body's corners. */
	at: Float32Array;
	/** part × corner × 3 */
	parts: Float32Array;
	/** The corner on the other side. */
	mirror: ArrayLike<number>;
	/** Corners by name, `_l` and `_r`. */
	marks: Record<string, number>;
	/** The edges of the upper lids, left and right. */
	lids: number[][];
	/** The middles of the eyeballs, left and right. */
	eyes: [number, number, number][];
}
/** Millimetres outward, up and forward; a mark with sides stands for both. */
type Moves = Record<string, [number, number, number]>;

const told: Record<string, Moves> = {
	smile: {
		mouth: [2.6, 3, -1.6],
		cheek: [1, 1.2, 0.6],
		bone: [0.2, 1, 0.8],
		liddn: [0, 0.4, 0],
		lip1: [0, 0.3, -0.4],
		lip2: [0, 0.2, -0.4],
		lip3: [0, 0.2, -0.4],
		lip4: [0, 0.2, -0.4],
		lidup: [0, 0, 0],
	},
	laugh: {
		mouth: [5, 5.4, -3.2],
		cheek: [2, 3, 1.2],
		bone: [0.5, 2.4, 1.6],
		liddn: [0, 1.3, 0],
		lip1: [0, 1, -1.2],
		lip2: [0, 0.8, -1.2],
		lip3: [0, 0.8, -1.2],
		lip4: [0, 0.6, -1.2],
		lidup: [0, -0.8, 0],
	},
	browsUp: {
		browin: [0, 4, 0],
		browmid: [0, 5, 0],
		browout: [0, 4, 0],
		lidup: [0, 0.5, 0],
		liddn: [0, 0, 0],
	},
	browsDown: {
		browin: [-2, -3.4, 0.6],
		browmid: [-0.8, -2.4, 0.3],
		browout: [0, 0, 0],
		lidup: [0, -0.5, 0],
		liddn: [0, 0.3, 0],
	},
	squint: {
		lidup: [0, -2, 0.4],
		liddn: [0, 1.4, 0.2],
		browmid: [0, -0.4, 0],
		cheek: [0, 0.5, 0],
	},
	pout: {
		mouth: [-5, 0, 1.6],
		lip1: [0, 0.4, 3],
		lip2: [0, 0, 3],
		lip3: [0, 0, 3],
		lip4: [0, -0.4, 3],
	},
};

/** Name → how far each corner moves, in metres. */
export function moods(whole: Whole): Record<string, Float32Array> {
	const { at, parts, mirror, marks, lids, eyes } = whole;
	const size = at.length;
	const count = parts.length / size;
	const solve = (aims: { v: number; to: number[] }[]) => {
		const rows = aims.flatMap(({ v, to }) =>
			to.map((n, k) => ({ at: v * 3 + k, n: n / 1000 })),
		);
		const m = rows.length;
		// By as many unknowns as there are aims: a = Bᵀ(BBᵀ + s)⁻¹t.
		const a = new Float64Array(m * (m + 1));
		rows.forEach((p, i) => {
			for (let k = 0; k <= i; k++) {
				const q = rows[k]!;
				let s = 0;
				for (let c = 0; c < count; c++)
					s += parts[c * size + p.at]! * parts[c * size + q.at]!;
				a[i * (m + 1) + k] = s;
				a[k * (m + 1) + i] = s;
			}
			a[i * (m + 1) + i]! += 0.0003 ** 2;
			a[i * (m + 1) + m] = p.n;
		});
		for (let i = 0; i < m; i++)
			for (let r = 0; r < m; r++) {
				if (r === i) continue;
				const f = a[r * (m + 1) + i]! / a[i * (m + 1) + i]!;
				if (f)
					for (let c = i; c <= m; c++)
						a[r * (m + 1) + c]! -= f * a[i * (m + 1) + c]!;
			}
		const out = new Float32Array(size);
		for (let c = 0; c < count; c++) {
			let much = 0;
			rows.forEach((p, i) => {
				much +=
					(parts[c * size + p.at]! * a[i * (m + 1) + m]!) / a[i * (m + 1) + i]!;
			});
			if (Math.abs(much) > 1e-6)
				for (let i = 0; i < size; i++) out[i]! += much * parts[c * size + i]!;
		}
		return out;
	};
	const turned = (much: Float32Array) =>
		much.map((_, i) => {
			const v = mirror[Math.floor(i / 3)]!;
			return much[v * 3 + (i % 3)]! * (i % 3 ? 1 : -1);
		});
	const made: Record<string, Float32Array> = {};
	for (const [name, moves] of Object.entries(told)) {
		const one = solve(
			Object.entries(moves).flatMap(([mark, [x, y, z]]) =>
				mark in marks
					? [{ v: marks[mark]!, to: [0, y, z] }]
					: [
							{ v: marks[`${mark}_l`]!, to: [x, y, z] },
							{ v: marks[`${mark}_r`]!, to: [-x, y, z] },
						],
			),
		);
		const other = turned(one);
		made[name] = one.map((n, i) => (n + other[i]!) / 2);
	}
	// A lid comes down over its eyeball to where the lower one waits.
	const [cx, cy, cz] = eyes[0]!;
	const low = at[marks.liddn_l! * 3 + 1]! + 0.0009;
	const blink = solve([
		...lids[0]!.map((v) => {
			const [x, y, z] = [0, 1, 2].map((k) => at[v * 3 + k]!) as [
				number,
				number,
				number,
			];
			const far = Math.hypot(x - cx, y - cy, z - cz) + 0.0002;
			const side = Math.min(1, Math.abs(x - cx - 0.001) / 0.0125);
			const to = low + (y - low) * side ** 3 * 0.8;
			const front = Math.sqrt(
				Math.max(1e-6, far ** 2 - (x - cx) ** 2 - (to - cy) ** 2),
			);
			return { v, to: [0, (to - y) * 1000, (cz + front - z) * 1000] };
		}),
		{ v: marks.liddn_l!, to: [0, 0.7, 0] },
		{ v: marks.browmid_l!, to: [0, 0, 0] },
	]);
	made.blinkLeft = blink;
	made.blinkRight = turned(blink);
	// What the brows do pulls the lids out of shape: round the eyes only the lid's own way of moving
	// counts, by so much of a blink.
	for (const [name, much] of [
		["browsUp", -0.1],
		["browsDown", 0.14],
		["squint", 0.42],
	] as const) {
		const own = made[name]!;
		for (let v = 0; v < size / 3; v++) {
			const near = Math.min(
				...eyes.map(([x, y]) =>
					Math.hypot(at[v * 3]! - x, (at[v * 3 + 1]! - y) * 1.15),
				),
			);
			const t = Math.min(1, Math.max(0, (near - 0.013) / 0.007));
			const kept = at[v * 3 + 2]! > 0 ? t * t * (3 - 2 * t) : 1;
			for (let k = v * 3; k < v * 3 + 3; k++)
				own[k] =
					own[k]! * kept + much * (made.blinkLeft[k]! + made.blinkRight[k]!);
		}
	}
	return made;
}
