/**
 * Thin cloth over somebody's head, and before their face. It is worked out for every picture from how they stand then:
 * from the top of the head it lies on what sticks out the furthest, hair and beard and all, and from there on it hangs. A
 * veil is lifted as a hand does it: its hem goes up before the cloth and over the head, and all of it follows.
 */
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Dressed } from "./dress";
import { dirOf, headReader, mix, smooth } from "./hair-head";
import type { Model } from "./model";
import type { Rig } from "./rig";

/** So many ways round the head, and how high one row is, in metres. */
const WAYS = 60;
const ROW = 0.008;
/** Steps from the top of the head to where it is the widest, and rows from there down. */
const DOME = 14;
const ROWS = 72;
/** All steps of such a line, with the top itself. */
const LINE = DOME + ROWS;
/** Metres that it is off what it lies on, and off clothes, which move under it. */
const OFF = 0.009;
const OFF_CLOTHES = 0.02;
/** Metres that the cloth that is lifted lies over the other. */
const OVER = 0.014;
/** How round it is cut: at 1 all of its front hem is as far from the top of the head. */
const ROUND = 0.8;
/** How deep its folds are at the hem, and how many there are all round. */
const FOLDS = 0.012;
const MANY = 13;

/** How they stand: where the head and the breast have gone to from the shape's own stance. */
export type Posed = { head: Matrix4; chest: Matrix4 };
export type How = {
	/** From lying folded on the head, 0, to hanging, 1. */
	laid: number;
	/** How far it has been lifted. */
	much: number;
};

type Meshes = readonly { at: Float32Array; index: ArrayLike<number> }[];
/** The corners of all faces, and places between them. */
function everywhere(
	all: Meshes,
	put: (x: number, y: number, z: number) => void,
) {
	for (const { at, index } of all)
		for (let i = 0; i < index.length; i += 3) {
			const [a, b, c] = [0, 1, 2].map((k) => index[i + k]! * 3) as [
				number,
				number,
				number,
			];
			for (const [u, v] of [
				[0, 0],
				[1, 0],
				[0, 1],
				[0.5, 0],
				[0, 0.5],
				[0.5, 0.5],
				[0.33, 0.33],
			] as const) {
				const of = (k: number) =>
					at[a + k]! * (1 - u - v) + at[b + k]! * u + at[c + k]! * v;
				put(of(0), of(1), of(2));
			}
		}
}
/** How far things reach from an upright line, so many ways round it, at every height from `top` down. */
function reaches([x, , z]: readonly number[], top: number, all: Meshes) {
	const far = new Float32Array(WAYS * ROWS);
	everywhere(all, (px, py, pz) => {
		const j = Math.round((top - py) / ROW);
		if (j < -1 || j > ROWS) return;
		const [dx, dz] = [px - x!, pz - z!];
		const out = Math.hypot(dx, dz);
		if (out > 0.3) return;
		const i = Math.round((Math.atan2(dx, dz) / (2 * Math.PI)) * WAYS);
		for (let a = -1; a <= 1; a++)
			for (let b = -1; b <= 1; b++) {
				if (j + b < 0 || j + b >= ROWS) continue;
				const k = (j + b) * WAYS + ((i + a + 2 * WAYS) % WAYS);
				far[k] = Math.max(far[k]!, out);
			}
	});
	return far;
}
/** Of such a table, between two ways. */
const looked = (table: Float32Array, row: number, way: number) => {
	const at = ((way / (2 * Math.PI)) * WAYS + 2 * WAYS) % WAYS;
	const i = Math.floor(at);
	const of = (k: number) => table[row * WAYS + (k % WAYS)]!;
	return mix(of(i), of(i + 1), at - i);
};

export function veils(model: Model, rig: Rig) {
	const reader = headReader(model, rig);
	/** `low`: metres below the chin at which its hem hangs; `fore`: how much of the cloth there is from the fold to that. */
	return (dressed: Dressed, { low, fore }: { low: number; fore: number }) => {
		const { made, clothes, pieces } = dressed;
		const skull = reader(made, clothes);
		const { c } = skull;
		const { skin } = model.parts;
		const heads: number[] = [];
		const bodies: number[] = [];
		for (let i = 0; i < skin.length; i += 3) {
			const three = [skin[i]!, skin[i + 1]!, skin[i + 2]!];
			(three.every((v) => v < model.head) ? heads : bodies).push(...three);
		}
		const own = new Set(clothes.map(({ name }) => name));
		const onHead = [
			{ at: made.at, index: heads },
			...pieces.filter(({ name }) => !own.has(name)),
		];
		const headFar = reaches(c, c[1], onHead);
		const bodyFar = reaches(c, c[1], [
			{ at: made.at, index: bodies },
			...clothes,
		]);
		// The upper half of the head, by how far it goes from its middle.
		const dome = new Float32Array(DOME * WAYS);
		for (let i = 0; i < DOME; i++)
			for (let j = 0; j < WAYS; j++)
				dome[i * WAYS + j] = skull.radius(
					dirOf((90 * i) / DOME, (360 * j) / WAYS),
				);
		everywhere(onHead, (x, y, z) => {
			const [dx, dy, dz] = [x - c[0], y - c[1], z - c[2]];
			const out = Math.hypot(dx, dy, dz);
			if (dy < 0 || out > 0.3) return;
			const down = (Math.acos(dy / out) / (Math.PI / 2)) * DOME;
			const way = (Math.atan2(dx, dz) / (2 * Math.PI)) * WAYS + WAYS;
			for (const i of [Math.floor(down), Math.ceil(down)])
				for (const j of [Math.floor(way), Math.ceil(way)]) {
					if (i >= DOME) continue;
					const k = i * WAYS + (j % WAYS);
					dome[k] = Math.max(dome[k]!, out);
				}
		});
		// (Hair is not even between two of these: each is as far as those beside it.)
		const first = dome.slice();
		for (let i = 0; i < DOME; i++)
			for (let j = 0; j < WAYS; j++)
				for (const a of [Math.max(0, i - 1), Math.min(DOME - 1, i + 1)])
					for (const b of [-1, 0, 1]) {
						const k = i * WAYS + j;
						const beside = first[a * WAYS + ((j + b + WAYS) % WAYS)]!;
						dome[k] = Math.max(dome[k]!, beside);
					}
		// (All ways are one right on top.)
		const crown = Math.max(...dome.subarray(0, WAYS));
		dome.fill(crown, 0, WAYS);

		/**
		 * From the top of the head outward, so many ways round: how far out and how high the cloth is there, and how much of
		 * it that has taken. `leans`: how far it hangs forward, and to the left, for each metre down, in the head's own frame.
		 */
		function hung(leans: readonly [number, number], round: number) {
			/** Of each way after the other, from the top on: how far out, how high, and how much of the cloth. */
			const lines = {
				out: new Float64Array(WAYS * LINE),
				high: new Float64Array(WAYS * LINE),
				long: new Float64Array(WAYS * LINE),
			};
			const rows: Float32Array[] = [];
			let before = dome.slice((DOME - 1) * WAYS);
			// (What it does over clothes that a bowed head has gone away from does not matter.)
			const near = 1 - smooth(0.15, 0.5, leans[0]);
			for (let j = 0; j < ROWS; j++) {
				let even = new Float32Array(WAYS);
				for (let i = 0; i < WAYS; i++) {
					const way = (2 * Math.PI * i) / WAYS;
					const goes = leans[0] * Math.cos(way) + leans[1] * Math.sin(way);
					const rests = headFar[j * WAYS + i]! + OFF;
					const body = looked(bodyFar, j, way + round);
					even[i] = Math.max(
						rests,
						near * (body ? body + OFF_CLOTHES : 0),
						before[i]! + ROW * Math.min(1.1, Math.max(-0.25, goes)),
					);
				}
				// (It goes smoothly over a nose, never into it.)
				for (let pass = 0; pass < 3; pass++) {
					const next = new Float32Array(WAYS);
					for (let i = 0; i < WAYS; i++) {
						const it = even[i]!;
						const a = even[(i + WAYS - 1) % WAYS]!;
						const b = even[(i + 1) % WAYS]!;
						next[i] = Math.max(it - 0.001, (2 * it + a + b) / 4);
					}
					even = next;
				}
				rows.push(even);
				before = even;
			}
			const { out, high, long } = lines;
			for (let i = 0; i < WAYS; i++) {
				const top = i * LINE;
				high[top] = c[1] + crown + OFF;
				for (let k = 1; k < LINE; k++) {
					const at = top + k;
					const down = ((Math.PI / 2) * k) / DOME;
					const far = k < DOME ? dome[k * WAYS + i]! + OFF : 0;
					out[at] = k < DOME ? Math.sin(down) * far : rows[k - DOME]![i]!;
					high[at] =
						c[1] + (k < DOME ? Math.cos(down) * far : (DOME - k) * ROW);
					const [wide, falls] = [
						out[at]! - out[at - 1]!,
						high[at]! - high[at - 1]!,
					];
					long[at] = long[at - 1]! + Math.hypot(wide, falls);
				}
			}
			return lines;
		}
		type Lines = ReturnType<typeof hung>;
		/** So much of the cloth away from the top, that way, and so far off what is under it: in the head's own frame. */
		function placed(lines: Lines, way: number, long: number, off: number) {
			const at = ((way / (2 * Math.PI)) * WAYS + 2 * WAYS) % WAYS;
			const i = Math.floor(at);
			let [out, high] = [0, 0];
			// (Of the two lines beside it, by how near it is to each.)
			for (let side = 0; side < 2; side++) {
				const top = ((i + side) % WAYS) * LINE;
				let k = top + 1;
				while (k < top + LINE - 1 && lines.long[k]! < long) k++;
				const span = lines.long[k]! - lines.long[k - 1]! || 1;
				const t = (long - lines.long[k - 1]!) / span;
				const wide = lines.out[k]! - lines.out[k - 1]!;
				const falls = lines.high[k]! - lines.high[k - 1]!;
				const much = side ? at - i : 1 - (at - i);
				out += much * (lines.out[k - 1]! + t * wide - (falls / span) * off);
				high += much * (lines.high[k - 1]! + t * falls + (wide / span) * off);
			}
			// (More cloth than there is room for goes into folds.)
			const deep = FOLDS * smooth(0.16, 0.5, long);
			const far = out + deep * (0.5 + 0.5 * Math.sin(way * MANY));
			return new Vector3(
				c[0] + Math.sin(way) * far,
				high,
				c[2] + Math.cos(way) * far,
			);
		}

		/** Metres from the top of the head down to where its hem hangs, for each metre of the cloth before the face. */
		const { high, long } = hung([0, 0], 0);
		const end = high
			.subarray(0, LINE)
			.findIndex((it) => it <= skull.chin - low);
		const hem = long[end < 0 ? LINE - 1 : end]!;
		const more = hem / fore;
		/** Where its middle is as it comes out of hands, folded, in the shape's own stance. */
		const comes = {
			bone: "head",
			at: new Matrix4().makeTranslation(c[0], c[1] + crown + OFF + 0.03, c[2]),
		};
		/**
		 * The cloth over a head as they stand: where a place of it is, so far to the left from its middle and so far before the
		 * fold, when it has been lifted so `much`.
		 */
		const draped = ({ head, chest }: Posed) => {
			const back = head.clone().invert();
			const down = new Vector3(0, -1, 0).transformDirection(back);
			const steep = Math.max(0.2, -down.y);
			const { y, w } = new Quaternion().setFromRotationMatrix(
				chest.clone().invert().multiply(head),
			);
			const lines = hung(
				[down.z / steep, down.x / steep],
				2 * Math.atan2(y, w),
			);
			return (u: number, s: number, much: number) => {
				// What is lifted has turned back on itself: the hem goes twice as far as the bend does.
				const bend = fore * (1 - much);
				const turned = s > bend;
				const own = turned ? 2 * bend - s : s;
				const off = turned ? OVER * smooth(0, 0.03, s - bend) : 0;
				// (Its front corners are cut round: or they would hang down in two points beside a chin.)
				const round = Math.sqrt(1 - Math.min(0.75, (ROUND * u * u) / hem ** 2));
				const along = own > 0 ? own * more * round : own;
				const way = Math.atan2(u, along);
				return placed(lines, way, Math.hypot(u, along), off).applyMatrix4(head);
			};
		};
		/** (Both hands on its hem and the cloth itself ask for one picture: how they stood lately is not worked out again.) */
		const lately: { posed: Posed; at: ReturnType<typeof draped> }[] = [];
		function over({ head, chest }: Posed) {
			const known = lately.find(
				({ posed }) => posed.head.equals(head) && posed.chest.equals(chest),
			);
			if (known) return known.at;
			const posed = { head: head.clone(), chest: chest.clone() };
			const at = draped(posed);
			lately.unshift({ posed, at });
			lately.length = Math.min(lately.length, 3);
			return at;
		}
		return {
			comes,
			over,
			/** Which way is out from them at a place, as their head is. */
			outward({ head }: Pick<Posed, "head">, place: Vector3) {
				const at = place.clone().applyMatrix4(head.clone().invert());
				at.sub(new Vector3(c[0], Math.min(at.y, c[1]), c[2]));
				return at.transformDirection(head);
			},
			/**
			 * All corners as they stand. `folded` and `sheet` are as the thing has them: folded about its middle, and flat (see
			 * `wears` in ../../src/player/drawn.ts).
			 */
			hangs(
				posed: Posed,
				folded: Float32Array,
				sheet: ArrayLike<number>,
				{ laid, much }: How,
				into: Float32Array,
			) {
				const at = over(posed);
				const on = posed.head.clone().multiply(comes.at);
				const [there, out] = [smooth(0, 0.4, laid), smooth(0.05, 1, laid)];
				const from = new Vector3();
				for (let v = 0; v < sheet.length / 2; v++) {
					// (It comes down over them from where it lies on their head, and never through it.)
					const place = at(sheet[v * 2]!, sheet[v * 2 + 1]! * out, much);
					if (there < 1)
						place.lerp(
							from.fromArray(folded, v * 3).applyMatrix4(on),
							1 - there,
						);
					place.toArray(into, v * 3);
				}
			},
		};
	};
}
