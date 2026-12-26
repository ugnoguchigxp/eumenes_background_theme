/** What a goat is harnessed with: a padded collar with a bell, a girth, and the straps that it draws the wagon by. */
import { BONE_INDEX } from "../../animals/rig";
import type { Body } from "./body";
import {
	add,
	between,
	cross,
	dot,
	type Held,
	onSkin,
	type P3,
	type Shape,
	type Skin,
	sub,
	unit,
} from "./shape";

const LEATHER: P3 = [0.4, 0.27, 0.2];
const PAD: P3 = [0.47, 0.21, 0.19];
const GOLD: P3 = [0.74, 0.6, 0.36];
/** Its bones that a strap goes with: none of a leg or of its head. */
const trunk = [1, 2, 3, 4, 5, 6, 7];
/** Held by what holds the skin below, but by its trunk alone. */
const calm = (held: Held): Held => {
	const own = held.filter(([bone]) => trunk.includes(bone));
	const all = own.reduce((sum, [, much]) => sum + much, 0);
	return all > 0.05
		? own.map(([bone, much]) => [bone, much / all] as const)
		: [[BONE_INDEX.chest, 1]];
};

type Ring = { middle: P3; way: P3; many: number; wide: number; thick: number };
/** A band round the skin in a plane through `middle`, `way` being the line across that. */
function band(
	shape: Shape,
	skin: Skin,
	{ middle, way, many, wide, thick }: Ring,
	rgb: P3,
	round = false,
) {
	const aside: P3 = [1, 0, 0];
	const up = unit(cross(way, aside));
	const found = Array.from({ length: many }, (_, i) => {
		const a = (2 * Math.PI * i) / many;
		const out = unit(add(add([0, 0, 0], aside, Math.cos(a)), up, Math.sin(a)));
		const on = [0, 0.5, -0.5].map((by) =>
			onSkin(skin, add(middle, way, by * wide), out),
		);
		if (!on[0]) throw new Error("no skin under a strap");
		const fars = on.map((it) => (it ? dot(sub(it.at, middle), out) : 0));
		return { out, far: Math.max(...fars), held: calm(on[0].held) };
	});
	// (It is drawn tight over what is hollow, and lies smooth over what is rough.)
	const fars = found.map(({ far }, i) => {
		const near = [-2, -1, 1, 2].map((by) => found[(i + by + many) % many]!.far);
		return Math.max(far, (far + near.reduce((a, b) => a + b, 0)) / 5);
	});
	const rows = found.map(({ out, held }, i) => {
		const at = add(middle, out, fars[i]!);
		const corner = (along: number, over: number) =>
			add(add(at, way, along * wide * 0.5), out, over * thick);
		const places = round
			? [
					corner(-0.8, -0.2),
					corner(-1, 0.45),
					corner(-0.5, 1),
					corner(0.5, 1),
					corner(1, 0.45),
					corner(0.8, -0.2),
				]
			: [corner(-1, -0.3), corner(-1, 1), corner(1, 1), corner(1, -0.3)];
		return { places: places.toReversed(), rgb, held };
	});
	shape.loops(rows, { closed: true });
	return {
		at: (i: number, over = thick) =>
			add(middle, found[i]!.out, fars[i]! + over),
		held: (i: number) => found[i]!.held,
		out: (i: number) => found[i]!.out,
		many,
	};
}

/** `gold`: what of it is of metal. `bones`: what its bell hangs on, and what stays with the wagon. `ties`: where the straps are tied to that, on its left. */
export function harnessed(
	shape: Shape,
	gold: Shape,
	{ heads }: Body,
	skin: Skin,
	bones: { bell: number; cart: number },
	ties: P3,
) {
	const jointOf = (name: keyof typeof BONE_INDEX): P3 => {
		const i = BONE_INDEX[name] * 3;
		return [heads[i]!, heads[i + 1]!, heads[i + 2]!];
	};
	const [low, high] = [jointOf("neck1"), jointOf("neck2")];
	const along = unit(add(sub(high, low), [0, 0, 0.09]));
	const collar = band(
		shape,
		skin,
		{
			middle: add(between(low, high, 0.12), [0, -0.05, 0]),
			way: along,
			many: 32,
			wide: 0.062,
			thick: 0.026,
		},
		PAD,
		true,
	);
	const girth = band(
		shape,
		skin,
		{
			middle: [0, 0.66, 0.545],
			way: unit([0, 0.06, 1]),
			many: 28,
			wide: 0.044,
			thick: 0.009,
		},
		LEATHER,
	);
	const nearest = (ring: typeof collar, wish: P3) =>
		Array.from({ length: ring.many }, (_, i) => i).toSorted(
			(a, b) => dot(ring.out(b), unit(wish)) - dot(ring.out(a), unit(wish)),
		)[0]!;
	/** A rod with a few places, held at its ends by what is there. */
	const strap = (line: readonly P3[], from: Held, to: Held, thick = 0.0125) =>
		shape.rod(line, {
			sides: 5,
			flat: 0.55,
			side: [0, 1, 0],
			thick: () => thick,
			rgb: () => LEATHER,
			held: (t) =>
				[
					...from.map(([bone, much]) => [bone, much * (1 - t)] as const),
					...to.map(([bone, much]) => [bone, much * t] as const),
				]
					.toSorted((a, b) => b[1] - a[1])
					.slice(0, 4),
		});
	const stud = (at: P3, held: Held, r: number) =>
		gold.loops(
			[
				[0, -r],
				[r, -0.35 * r],
				[r, 0.35 * r],
				[0.3 * r, r],
			].map(([wide, up]) => ({
				places: Array.from({ length: 6 }, (_, k): P3 => {
					const a = (-2 * Math.PI * k) / 6;
					return add(at, [
						Math.max(wide!, 1e-4) * Math.cos(a),
						up!,
						Math.max(wide!, 1e-4) * Math.sin(a),
					]);
				}),
				rgb: GOLD,
				held,
			})),
		);
	for (const side of [1, -1]) {
		const a = nearest(collar, [side, -0.42, 0]);
		const b = nearest(girth, [side, -0.3, 0]);
		const [from, to] = [collar.at(a, 0.016), girth.at(b, 0.012)];
		// (Over its shoulder: as far out as that is.)
		const line = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => {
			const at = between(from, to, t);
			const on = onSkin(skin, [0, at[1], at[2]], [side, 0, 0]);
			const out = Math.max(Math.abs(at[0]), Math.abs(on?.at[0] ?? 0) + 0.01);
			return [side * out, at[1], at[2]] as const;
		});
		strap(line, collar.held(a), girth.held(b));
		const tie: P3 = [side * ties[0], ties[1], ties[2]];
		strap(
			[0, 0.25, 0.5, 0.75, 1].map((t) => between(to, tie, t)),
			girth.held(b),
			[[bones.cart, 1]],
			0.0135,
		);
		stud(from, collar.held(a), 0.022);
		stud(to, girth.held(b), 0.019);
	}
	for (const x of [0.5, -0.5, 1.1, -1.1]) {
		const i = nearest(collar, [x, -1, 0]);
		stud(collar.at(i, 0.024), collar.held(i), 0.012);
	}
	// The bell at its breast.
	const front = nearest(collar, [0, -1, 0]);
	const hangs = add(collar.at(front, 0.02), [0, -0.012, 0.012]);
	gold.loops(
		[
			[0.008, 0.006],
			[0.022, -0.004],
			[0.03, -0.028],
			[0.036, -0.056],
			[0.047, -0.072],
			[0.04, -0.074],
			[0.002, -0.05],
		].map(([wide, up]) => ({
			places: Array.from({ length: 10 }, (_, k): P3 => {
				const a = (2 * Math.PI * k) / 10;
				return add(hangs, [wide! * Math.cos(a), up!, wide! * Math.sin(a)]);
			}),
			rgb: GOLD,
			held: [[bones.bell, 1]] as Held,
		})),
	);
	const top = nearest(collar, [0, 1, 0]);
	return { bell: hangs, withers: collar.at(top) };
}
