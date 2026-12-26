/** The hair of a horse that hangs: its mane, its forelock, its tail, and what it has about its feet. */
import { randomOf } from "../random";
import { add, scale, smooth, unit, type V } from "../vector";
import type { Measures } from "./build";
import { gathered, outOf, setOn, strand } from "./lying";
import type { Flesh, Skinned } from "./skin";
import type { Middle, Skeleton } from "./skeleton";
import type { HorseAsked } from "./values";

type Kept = { m: Measures; bones: Skeleton; flesh: Flesh; seed: number };
/** As a strand of hair is broad: soon at its broadest, and then to a point. */
const tapered = (most: number) => (t: number) =>
	most * Math.max(0.03, smooth(-0.25, 0.22, t) * (1 - t ** 2.2));

/** The line of the crest, from the withers to the poll. */
function crestOf({ bones, flesh }: Kept, many: number) {
	const { spots } = bones;
	const under = (["neck1", "neck2", "neck3", "neck4", "head"] as const).map(
		(name) => spots[name],
	);
	const over = (["mane1", "mane2", "mane3", "mane4", "forelock"] as const).map(
		(name) => spots[name],
	);
	return Array.from({ length: many }, (_, i) => {
		const at = (0.02 + (0.95 * i) / (many - 1)) * (under.length - 1);
		const k = Math.min(under.length - 2, Math.floor(at));
		const t = at - k;
		const between = (all: readonly V[]): V =>
			add(scale(all[k]!, 1 - t), all[k + 1]!, t);
		const [from, to] = [between(under), between(over)];
		const way = unit([0, to[1] - from[1], to[2] - from[2]]);
		let [low, high] = [0, 0.5];
		for (let n = 0; n < 16; n++) {
			const middle = (low + high) / 2;
			if (flesh.far(...add(from, way, middle)) < 0) low = middle;
			else high = middle;
		}
		return { at: add(from, way, low), way, part: at / (under.length - 1) };
	});
}
const maneBones = ["mane1", "mane2", "mane3", "mane4"] as const;

/** The mane falls to its right. */
export function maneOf(
	kept: Kept,
	how: HorseAsked["mane"],
): Skinned | undefined {
	if (how === "none") return undefined;
	const { m, flesh, seed } = kept;
	const { high: H, hair } = m;
	const all = gathered();
	const random = randomOf(seed, 11);
	/** Half of it is moved by itself, the more the nearer to the tips. */
	const heldBy = (root: V, part: number, loose: number) => {
		const own = flesh.held(...root);
		const near = Math.min(3, Math.max(0, part * 4 - 0.5));
		const k = Math.min(2, Math.floor(near));
		return (t: number) => {
			const much = loose * smooth(0.1, 0.9, t);
			const held = new Map([...own].map(([bone, w]) => [bone, w * (1 - much)]));
			held.set(
				maneBones[k]!,
				(held.get(maneBones[k]!) ?? 0) + much * (1 - near + k),
			);
			held.set(
				maneBones[k + 1]!,
				(held.get(maneBones[k + 1]!) ?? 0) + much * (near - k),
			);
			return held;
		};
	};
	if (how === "standing" || how === "plaited") {
		const plaits = how === "plaited";
		const many = plaits ? 13 : 34;
		for (const { at, way, part } of crestOf(kept, many)) {
			const long = plaits
				? 0.045 * H
				: H *
					(0.055 + 0.02 * Math.sin(Math.PI * part)) *
					(0.9 + 0.2 * random());
			const line = Array.from({ length: 6 }, (_, i): V => {
				const t = i / 5;
				const round = plaits ? Math.sin(t * Math.PI) * 0.35 : 0;
				return add(
					add(at, way, -0.012 * H + t * long * (plaits ? 0.75 : 1)),
					[-1, 0, 0],
					(plaits ? round : 0.1 * t * t) * long,
				);
			});
			strand(all, {
				line,
				outs: line.map(() => [-1, 0, 0] as V),
				wide: plaits
					? (t) =>
							0.017 * H * Math.sin(Math.PI * Math.min(0.97, 0.18 + 0.8 * t))
					: (t) => 0.021 * H * (1 - 0.6 * t ** 3),
				thick: (t) => (plaits ? 0.017 : 0.009) * H * (1 - 0.75 * t ** 2),
				held: heldBy(at, part, 0),
				extra: { shade: random() },
			});
		}
		return all.done();
	}
	const long = (how === "short" ? 0.07 : 0.1 + 0.17 * hair) * H;
	const many = 25;
	// (A pony has so much that it falls to both sides.)
	const falls =
		hair > 0.8 && how === "long" ? ([-1, 1, -1] as const) : ([-1, -1] as const);
	for (const [layer, side] of falls.entries())
		for (const { at, part } of crestOf(kept, many)) {
			const reach =
				long *
				(0.72 + 0.4 * Math.sin(Math.PI * (0.15 + 0.7 * part))) *
				(0.82 + 0.36 * random()) *
				(layer ? 0.72 : 1);
			const steps = 9;
			const off = (layer ? 0.013 : 0.007) * H;
			const line: V[] = [];
			const outs: V[] = [];
			const sway = (random() - 0.5) * 0.5;
			const curl = random() * 6;
			let it = setOn(flesh, add(at, [-0.6 * side, 0, 0], 0.012 * H), 0.002 * H);
			for (let i = 0; i < steps; i++) {
				const out = outOf(flesh, it);
				line.push(it);
				outs.push(out);
				// (Over to the side first, then down along the neck; where that goes in under itself, it hangs.)
				const t = i / (steps - 1);
				const way: V = [
					side * 1.5 * (1 - smooth(0, 0.35, t)),
					-0.25 - t,
					0.12 + sway + 0.22 * Math.sin(curl + t * 5),
				];
				const lies = smooth(-0.15, 0.35, out[1]);
				const along = unit(
					add(
						way,
						out,
						-(way[0] * out[0] + way[1] * out[1] + way[2] * out[2]) *
							(out[1] > 0 ? 1 : lies),
					),
				);
				const next = add(it, along, reach / (steps - 1));
				const clear = off * smooth(-0.2, 0.3, t) + 0.012 * H * t * t;
				it =
					lies > 0.5 || flesh.far(...next) < clear
						? setOn(flesh, next, clear)
						: next;
			}
			strand(all, {
				line,
				outs,
				wide: tapered((layer ? 0.021 : 0.027) * H),
				thick: tapered(0.0085 * H),
				held: heldBy(at, part, 0.75),
				extra: { shade: random() },
			});
		}
	return all.done();
}

export function forelockOf(
	{ m, bones, flesh, seed }: Kept,
	how: HorseAsked["mane"],
): Skinned | undefined {
	if (how !== "long" && how !== "short") return undefined;
	const { high: H, hair } = m;
	const { head } = bones;
	const all = gathered();
	const random = randomOf(seed, 12);
	const reach = (how === "short" ? 0.16 : 0.24 + 0.26 * hair) * head.long;
	for (let n = 0; n < 7; n++) {
		const aside = ((n - 3) / 3) * 0.05 * head.long;
		let it = setOn(
			flesh,
			[
				aside * 0.6,
				head.at[1] + head.out[0] * 0.1 * head.long,
				head.at[2] + head.out[1] * 0.1 * head.long,
			],
			0.002 * H,
		);
		const line: V[] = [];
		const outs: V[] = [];
		const own = reach * (0.75 + 0.45 * random());
		for (let i = 0; i < 8; i++) {
			const t = i / 7;
			const out = outOf(flesh, it);
			line.push(it);
			outs.push(out);
			it = setOn(
				flesh,
				add(
					it,
					[
						aside * 0.35 + 0.02 * head.long * Math.sin(n * 2.4 + t * 4),
						head.along[0] * own,
						head.along[1] * own,
					],
					1 / 7,
				),
				(0.007 + 0.006 * Math.sin(Math.PI * t)) * H,
			);
		}
		strand(all, {
			line,
			outs,
			wide: tapered(0.017 * H),
			thick: tapered(0.0075 * H),
			held: (t) =>
				new Map([
					["head", 1 - 0.7 * t],
					["forelock", 0.7 * t],
				]),
			extra: { shade: random() },
		});
	}
	return all.done();
}

const tailBones = [
	"tail1",
	"tail2",
	"tail3",
	"tail4",
	"tail5",
	"tail6",
] as const satisfies readonly Middle[];
export function tailOf({ m, bones, seed }: Kept): Skinned {
	const { high: H, hair, foal } = m;
	const all = gathered();
	const random = randomOf(seed, 13);
	const spots = tailBones.map((name) => bones.spots[name]);
	const ends =
		spots[0]![1] - H * (0.36 + 0.42 * Math.min(1, hair)) * (1 - 0.35 * foal);
	/** The middle of the tail so high up. */
	const middle = (y: number): number => {
		for (let k = 1; k < spots.length; k++) {
			const [a, b] = [spots[k - 1]!, spots[k]!];
			if (y >= b[1] || k === spots.length - 1)
				return a[2] + ((b[2] - a[2]) * (y - a[1])) / (b[1] - a[1]);
		}
		return spots.at(-1)![2];
	};
	const held = (at: V) => {
		const k = spots.findLastIndex(([, y]) => y >= at[1]);
		const i = Math.max(0, k);
		const next = spots[i + 1];
		if (!next) return new Map([[tailBones[i]!, 1]]);
		const t = Math.min(
			1,
			Math.max(0, (spots[i]![1] - at[1]) / (spots[i]![1] - next[1])),
		);
		return new Map([
			[tailBones[i]!, 1 - t],
			[tailBones[i + 1]!, t],
		]);
	};
	const full = 0.036 + 0.036 * hair;
	const many = 30;
	for (let n = 0; n < many; n++) {
		// (Round the dock, and from its root to its end; those further down lie within.)
		const turn = ((n * 0.381966) % 1) * 2 * Math.PI;
		const from = 0.02 + 0.6 * ((n * 0.618034) % 1);
		const start = spots[0]![1] - from * (spots[0]![1] - spots[2]![1]);
		const end = ends + (spots[0]![1] - ends) * 0.34 * random() ** 1.6;
		const [cx, cz] = [Math.sin(turn), -Math.cos(turn)];
		const curl = random() * 6;
		const line = Array.from({ length: 12 }, (_, i): V => {
			const t = i / 11;
			const y = start + (end - start) * t;
			const out =
				H * (0.012 + full * Math.sin(Math.PI * Math.min(0.86, 0.1 + t * 0.8)));
			const wave =
				(0.006 + 0.05 * foal) * H * Math.sin(curl + t * (5 + 9 * foal));
			return [
				cx * out * 0.72 + wave,
				y,
				middle(y) + cz * out - 0.012 * H * t + wave * 0.6,
			];
		});
		strand(all, {
			line,
			outs: line.map(() => [cx, 0.15, cz] as V),
			wide: tapered((0.022 + 0.008 * hair) * H),
			thick: tapered(0.011 * H),
			held: (_, at) => held(at),
			extra: { shade: random() },
		});
	}
	return all.done();
}

/** About each foot, from behind the joint down over the hoof. */
export function featherOf({
	m,
	bones,
	flesh,
	seed,
}: Kept): Skinned | undefined {
	const { high: H, feather } = m;
	// (With so little the few hairs would look like chips of wood.)
	if (feather < 0.2) return undefined;
	const all = gathered();
	const random = randomOf(seed, 14);
	for (const [top, joint, end] of [
		["cannon", "pastern", "hoof"],
		["shank", "ankle", "heel"],
	] as const)
		for (const side of [1, -1]) {
			const [a, b, c] = [top, joint, end].map((name) => bones.spots[name]) as [
				V,
				V,
				V,
			];
			const many = 17;
			for (let n = 0; n < many; n++) {
				const turn = ((n / (many - 1)) * 2 - 1) * (1.4 + 1.5 * feather);
				const [cx, cz] = [Math.sin(turn), -Math.cos(turn)];
				const behind = 0.5 + 0.5 * Math.cos(turn);
				const up = (0.1 + 0.5 * feather * behind) * (0.6 + 0.6 * random());
				const from = b[1] + (a[1] - b[1]) * Math.min(0.75, up);
				const to = Math.max(
					0.012 * H,
					c[1] - (0.02 + 0.05 * feather) * H * (0.5 + random()),
				);
				const line = Array.from({ length: 7 }, (_, i): V => {
					const t = i / 6;
					const y = from + (to - from) * t;
					const near = y > b[1] ? 0 : (b[1] - y) / (b[1] - c[1]);
					const [x, z] = [b[0], y > b[1] ? b[2] : b[2] + (c[2] - b[2]) * near];
					const root = setOn(
						flesh,
						[x + cx * 0.03 * H, y, z + cz * 0.03 * H],
						0.001,
					);
					const flare = H * (0.004 + 0.034 * feather * t * t);
					return [side * (root[0] + cx * flare), y, root[2] + cz * flare];
				});
				const s = side > 0 ? "L" : "R";
				strand(all, {
					line,
					outs: line.map(() => [side * cx, 0.1, cz] as V),
					wide: tapered(0.0125 * H),
					thick: tapered(0.006 * H),
					held: (_, at) => {
						const t = smooth(b[1] + 0.03 * H, b[1] - 0.03 * H, at[1]);
						return new Map([
							[`${top}${s}`, 1 - t],
							[`${joint}${s}`, t],
						]);
					},
					extra: { shade: random() },
				});
			}
		}
	return all.done();
}
