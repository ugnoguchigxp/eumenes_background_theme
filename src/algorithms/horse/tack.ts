/** What a horse has on: straps about its head, a girdle, blinders, or a saddle. */
import { add, cross, scale, sub, unit, type V } from "../vector";
import type { Measures } from "./build";
import { comesOut, gathered, outOf, setOn, strap } from "./lying";
import type { Flesh, Skinned } from "./skin";
import type { Skeleton } from "./skeleton";
import type { HorseAsked } from "./values";

export type Tack = { leather: Skinned; metal?: Skinned; cloth?: Skinned };

export function tackOf(
	on: HorseAsked["tack"],
	m: Measures,
	bones: Skeleton,
	flesh: Flesh,
): Tack | undefined {
	if (on === "none") return undefined;
	const { high: H } = m;
	const { head } = bones;
	const L = head.long;
	const leather = gathered();
	const metal = gathered();
	const cloth = gathered();
	const put = (x: number, s: number, v: number): V => [
		x * L,
		head.at[1] + (head.along[0] * s + head.out[0] * v) * L,
		head.at[2] + (head.along[1] * s + head.out[1] * v) * L,
	];
	const along: V = [0, ...head.along];
	const out: V = [0, ...head.out];
	const onHead = () => new Map([["head", 1]]);
	const [wide, thick] = [0.0175 * H, 0.0032 * H];
	/** Round the head at so far down it, leaning by `lean`: from its middle outward at each turn, 0 being the bridge of the nose. */
	const round = (
		s: number,
		lean: number,
		from: number,
		to: number,
		many: number,
		middle = 0,
	) =>
		Array.from({ length: many }, (_, k) => {
			const turn = from + ((to - from) * k) / (many - 1);
			const way = unit(
				add(
					add(scale(out, Math.cos(turn)), [1, 0, 0], Math.sin(turn)),
					along,
					lean * Math.cos(turn),
				),
			);
			return comesOut(flesh, put(0, s, middle), way, 0.45 * L);
		});
	const closed = (s: number, lean: number, many: number, middle = 0) =>
		round(s, lean, 0, 2 * Math.PI, many + 1, middle).slice(0, many);
	const tight = { wide, thick, held: onHead };
	// The noseband, and the strap behind the ears and round the throat.
	strap(leather, flesh, closed(0.62, 0.1, 26), { ...tight, closed: true });
	strap(leather, flesh, closed(0.1, -0.5, 30, -0.02), {
		...tight,
		closed: true,
	});
	for (const side of [1, -1]) {
		// Down the cheek from there to the noseband.
		const cheek = Array.from({ length: 9 }, (_, k): V => {
			const t = k / 8;
			return comesOut(
				flesh,
				put(0, 0.11 + 0.5 * t, -0.055 + 0.03 * t),
				[side, 0, 0],
				0.3 * L,
			);
		});
		strap(leather, flesh, cheek, tight);
		ring(cheek.at(-1)!, 0.024 * H);
		ring(cheek[0]!, 0.02 * H);
	}
	const bridled = on === "bridle" || on === "saddle";
	if (bridled) {
		strap(leather, flesh, round(0.17, -0.1, -1.7, 1.7, 17), {
			...tight,
			wide: wide * 0.8,
		});
		for (const side of [1, -1]) {
			const mouth = comesOut(
				flesh,
				put(0, 0.83, -0.045),
				[side, 0, 0],
				0.3 * L,
			);
			strap(
				leather,
				flesh,
				Array.from({ length: 5 }, (_, k) =>
					comesOut(
						flesh,
						put(0, 0.61 + 0.2 * (k / 4), -0.03 - 0.012 * (k / 4)),
						[side, 0, 0],
						0.3 * L,
					),
				),
				{ ...tight, wide: wide * 0.8 },
			);
			ring(mouth, 0.026 * H);
			// The rein, up along the neck to the withers.
			const ends = [mouth, bones.spots.mane2, bones.spots.mane1] as const;
			const line = Array.from({ length: 15 }, (_, k): V => {
				const t = k / 14;
				const [a, b] = [ends[0], ends[2]];
				const at = add(scale(a, 1 - t), b, t);
				const sag: V = [
					side * 0.085 * H * Math.sin(Math.PI * t),
					-0.055 * H * Math.sin(Math.PI * t),
					0,
				];
				const free = add(at, sag);
				return flesh.far(...free) < 0.006 * H
					? setOn(flesh, free, 0.006 * H)
					: free;
			});
			loose(line, 0.012 * H, side);
		}
	}
	if (on === "blinders")
		for (const side of [1, -1]) {
			// A stiff square beside each eye, on the strap down the cheek and out ahead from there.
			const middle = put(0, 0.29, 0.035);
			const at = comesOut(flesh, middle, [side, 0, 0], 0.3 * L);
			const flat = add(at, [side, 0, 0], 0.016 * H);
			const ahead = unit(add(along, [side, 0, 0], 0.34));
			const face = unit(cross(out, ahead));
			plate(
				flat,
				ahead,
				out,
				scale(face, Math.sign(face[0]) * side),
				0.047 * H,
			);
		}
	if (on === "girdle" || on === "blinders" || on === "saddle") {
		const z = bones.spots.forearm[2] - 0.13 * H;
		const y = bones.spots.ribs[1] - 0.06 * H;
		const many = 40;
		strap(
			leather,
			flesh,
			Array.from({ length: many }, (_, k) => {
				const turn = (k / many) * 2 * Math.PI;
				return comesOut(
					flesh,
					[0, y, z],
					[Math.sin(turn), Math.cos(turn), 0],
					0.5 * H,
				);
			}),
			{ wide: 0.055 * H, thick: 0.005 * H, closed: true },
		);
	}
	if (on === "saddle") seat();
	return {
		leather: leather.done(),
		metal: metal.done(),
		...(on === "saddle" && { cloth: cloth.done() }),
	};

	/** A ring of metal that lies on the skin. */
	function ring(at: V, r: number) {
		const own = outOf(flesh, at);
		const middle = setOn(flesh, at, 0.004 * H);
		const a = unit(
			sub(along, scale(own, along[1] * own[1] + along[2] * own[2])),
		);
		const b = cross(own, a);
		const [ROUND, THIN] = [16, 5];
		const thin = r * 0.17;
		const rows = Array.from({ length: ROUND }, (_, k) => {
			const turn = (k / ROUND) * 2 * Math.PI;
			const way = add(scale(a, Math.cos(turn)), b, Math.sin(turn));
			return Array.from({ length: THIN }, (_, n) => {
				const round = (n / THIN) * 2 * Math.PI;
				const off = add(scale(way, Math.cos(round)), own, Math.sin(round));
				return metal.corner(add(add(middle, way, r), off, thin), off, onHead());
			});
		});
		rows.forEach((row, k) => {
			const next = rows[(k + 1) % ROUND]!;
			for (let n = 0; n < THIN; n++) {
				const m1 = (n + 1) % THIN;
				metal.face(row[n]!, next[n]!, next[m1]!, row[m1]!);
			}
		});
	}
	/** A flat square with some thickness: its middle, two of its sides, the way it looks, and half as long as it is. */
	function plate(at: V, u: V, v: V, w: V, half: number) {
		const deep = 0.0035 * H;
		for (const face of [1, -1]) {
			const ids = [
				[-1, -0.8],
				[-0.8, -1],
				[0.8, -1],
				[1, -0.8],
				[1, 0.8],
				[0.8, 1],
				[-0.8, 1],
				[-1, 0.8],
			].map(([a, b]) =>
				leather.corner(
					add(add(add(at, u, a! * half), v, b! * half), w, (face * deep) / 2),
					scale(w, face),
					onHead(),
				),
			);
			if (dotted(cross(u, v), w) * face > 0) leather.face(...ids);
			else leather.face(...ids.toReversed());
		}
	}
	/** A strap that hangs free. */
	function loose(line: readonly V[], broad: number, side: number) {
		const rows = line.map((at, i) => {
			const t = i / (line.length - 1);
			const held = new Map([
				["head", Math.max(0, 1 - t * 2.2)],
				["neck3", Math.max(0, 1 - Math.abs(t - 0.45) * 2.6)],
				["neck1", Math.max(0, t * 1.8 - 0.8)],
			]);
			return (
				[
					[-0.5, 1],
					[0.5, 1],
					[0.5, -1],
					[-0.5, -1],
				] as const
			).map(([v, n]) =>
				leather.corner(
					add(add(at, [0, v * broad, 0]), [side, 0, 0], n * 0.0015 * H),
					[side * n, 0, 0],
					held,
				),
			);
		});
		for (let i = 1; i < rows.length; i++)
			for (let k = 0; k < 4; k++) {
				const n = (k + 1) % 4;
				const quad = [
					rows[i - 1]![k]!,
					rows[i]![k]!,
					rows[i]![n]!,
					rows[i - 1]![n]!,
				];
				leather.face(...(side > 0 ? quad.toReversed() : quad));
			}
	}
	/** A cloth over the back, and a saddle on that. */
	function seat() {
		const middle = bones.spots.ribs[2] - 0.03 * H;
		const y = bones.spots.ribs[1] - 0.08 * H;
		const shell = (
			all: typeof cloth,
			long: number,
			down: (t: number) => number,
			off: (t: number, u: number) => number,
		) => {
			const [ALONG, ROUND] = [14, 22];
			let before: number[] | undefined;
			for (let i = 0; i <= ALONG; i++) {
				const t = (i / ALONG) * 2 - 1;
				const row = Array.from({ length: ROUND + 1 }, (_, k) => {
					const u = (k / ROUND) * 2 - 1;
					const turn = u * down(t);
					const at = comesOut(
						flesh,
						[0, y, middle + t * long],
						[Math.sin(turn), Math.cos(turn), 0],
						0.6 * H,
					);
					const own = outOf(flesh, at);
					return all.corner(
						add(at, own, off(t, u) * H),
						own,
						flesh.held(...at),
					);
				});
				if (before)
					for (let k = 0; k < ROUND; k++)
						all.face(before[k]!, row[k]!, row[k + 1]!, before[k + 1]!);
				before = row;
			}
		};
		shell(
			cloth,
			0.2 * H,
			() => 1.62,
			() => 0.007,
		);
		shell(
			leather,
			0.155 * H,
			(t) => 1.05 + 0.75 * Math.exp(-(((t - 0.25) / 0.42) ** 2)),
			(t, u) =>
				0.014 +
				Math.max(0, 1 - Math.abs(u) * 2.4) *
					(0.012 + 0.04 * Math.abs(t) ** 3 * (t < 0 ? 1.15 : 0.8)),
		);
	}
}
const dotted = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
