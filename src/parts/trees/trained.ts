import { createRandom } from "../backdrop-gl";
import {
	add,
	clamp,
	length,
	mix,
	scale,
	smooth,
	sub,
	unit,
	type V,
} from "../vector";
import { type Habit, pipes, type Skeleton } from "./grow";

/**
 * How a gardener has shaped a tree over the years: a trunk that bends, and flat shelves of leaves one over the
 * other with the sky between them. The form is laid down first and the twigs grow only within it, as they are
 * clipped to. Lengths are shares of the height, places along the trunk run from 0 (its foot) to 1.
 */
export type Training = {
	/** How far its top stands aside of its foot, how many times the trunk bends on the way, and how wide: less and less. */
	lean: number;
	bends: number;
	sway: number;
	/** How many shelves there are, and where the lowest limb leaves the trunk. */
	shelves: number;
	from: number;
	/** Half the width of the lowest shelf and of the topmost, and how thick one is for its half width. */
	wide: readonly [number, number];
	thick: number;
	/** How far from the trunk the middle of the lowest and of the topmost but one are. */
	reach: readonly [number, number];
	/** So many times as far is the lowest limb led out over the ground, or the water. */
	led: number;
	/** How many of the lowest have a second, smaller shelf on the trunk's other side. */
	doubled: number;
};

/** Points of free space in a shelf to each square of one internode, seen from above. */
const DENSITY = 1.5;
/** Of an internode: space this near to a twig is taken. */
const TAKEN = 1.35;
/** Twigs keep to the level: how much of their way up or down is left. */
const LEVEL = 0.45;
/** So much of its first way a twig has from what it springs from: it leaves that aslant, and not square to it. */
const ONWARD = 0.55;
/** How much thinner the trunk is at its top than at its foot, at the most, and a limb than the trunk where it leaves it. */
const TAPER = 0.8;
const LIMB = 0.45;
/** More than this many internodes after one another no twig has. */
const SEASONS = 24;

/** The trunk's line. Its bends are as seen from the front, +z, with a little to and fro. */
function trunkOf(
	{ lean, bends, sway }: Training,
	height: number,
	turn: number,
) {
	return (t: number): V => {
		const aside = Math.sin(t * bends * Math.PI) * sway * height * (1 - 0.8 * t);
		return [
			aside * Math.cos(turn) + lean * height * t * (1.5 - 0.5 * t),
			t * height * 0.93,
			aside * Math.sin(turn) * 0.8 +
				(Math.sin(t * 5 + 1) - Math.sin(1)) * sway * height * 0.35,
		];
	};
}

type Shelf = {
	/** Where on the trunk its limb comes from. */
	t: number;
	middle: V;
	/** Half its width and half its height. */
	wide: number;
	high: number;
};

/** Where the shelves are: the limbs leave by the outside of a bend, to the left and the right by turns. */
function shelvesOf(
	form: Training,
	height: number,
	trunk: (t: number) => V,
	turn: number,
	random: () => number,
) {
	const { shelves, from, wide, thick, reach, led, bends, doubled } = form;
	const all: Shelf[] = [];
	for (let k = 0; k < shelves; k++) {
		const top = k === shelves - 1;
		const f = top ? 1 : k / (shelves - 1);
		// (The closer the higher, and never quite evenly.)
		const uneven = k && !top ? (random() - 0.5) * 0.07 : 0;
		const t = from + (1 - from) * (f ** 0.85 + uneven);
		const base = trunk(t);
		const own = height * mix(...wide, f) * (0.9 + 0.25 * random());
		const outside = Math.cos(t * bends * Math.PI) > 0 ? 0 : Math.PI;
		const way = turn + outside + (k % 2 ? Math.PI : 0) + (random() - 0.5) * 1.5;
		const far = top
			? 0
			: height * mix(...reach, f) * (k ? 0.85 + 0.3 * random() : led);
		const put = (angle: number, out: number, half: number, lift: number) =>
			all.push({
				t,
				middle: [
					base[0] + Math.cos(angle) * out,
					base[1] + lift * height,
					base[2] + Math.sin(angle) * out,
				],
				wide: half,
				high: half * thick,
			});
		put(way, far, own, top ? 0.02 : -0.012);
		if (k < doubled)
			put(
				way + Math.PI + (random() - 0.5) * 1.1,
				(k ? far : far / led) * 0.9,
				own * 0.84,
				0.016,
			);
	}
	return all;
}

/** Places spread through a shelf: flat below, and above a cloud, highest in its middle. */
function spaceIn(
	{ middle, wide, high }: Shelf,
	step: number,
	random: () => number,
) {
	const many = Math.round(((Math.PI * wide * wide) / (step * step)) * DENSITY);
	const points: V[] = [];
	while (points.length < many) {
		const x = random() * 2 - 1;
		const z = random() * 2 - 1;
		const y = random();
		const off = x * x + z * z;
		if (off > 1 || y > 1 - off ** 1.5) continue;
		points.push([
			middle[0] + x * wide,
			middle[1] + (y - 0.25) * high,
			middle[2] + z * wide,
		]);
	}
	return points;
}

/** The skeleton of a tree trained to `form`; `habit` gives its height, its girth and how long its internodes are. */
export function trained(form: Training, habit: Habit, seed: number): Skeleton {
	if (form.shelves < 2)
		throw new Error("a trained tree has two shelves or more");
	const random = createRandom(seed);
	const { height, internode } = habit;
	const step = internode.long;
	const at: V[] = [];
	const parent: number[] = [];
	const next: number[] = [];
	const order: number[] = [];
	const limb: number[] = [];
	const along: number[] = [];
	const count: number[] = [];
	/** Puts a node on `from`: carrying its axis on if nothing does yet, else as a side shoot; `onto`: the limb it is of, if not one of its own. */
	function put(p: V, from: number, onto?: number, aside = false) {
		const node = at.length;
		const onward = from >= 0 && next[from]! < 0 && !aside;
		const long = from < 0 ? 0 : length(sub(p, at[from]!));
		at.push(p);
		parent.push(from);
		next.push(-1);
		const rank = from < 0 ? 0 : order[from]! + (onward ? 0 : 1);
		order.push(rank);
		limb.push(rank ? (onto ?? node) : -1);
		along.push(onward ? along[from]! + long : long);
		count.push(from < 0 ? 0 : onward ? count[from]! + 1 : 1);
		if (onward) next[from] = node;
		return node;
	}

	const turn = random() * 0.6;
	const trunk = trunkOf(form, height, turn);
	const parts = Math.ceil((height * 1.05) / (step * 1.6));
	for (let i = 0; i <= parts; i++) put(trunk(i / parts), i - 1);
	/** Where on the trunk each limb comes from. */
	const roots = new Map<number, number>();

	for (const shelf of shelvesOf(form, height, trunk, turn, random)) {
		const { middle, wide, high, t } = shelf;
		/** What of its limb is in the shelf: from there the twigs go out. */
		const bearing: number[] = [];
		let own = -1;
		if (t === 1) bearing.push(parts - 1, parts);
		else {
			const root = Math.round(t * parts);
			const base = at[root]!;
			const flat = sub([middle[0], base[1], middle[2]], base);
			const out = unit(flat);
			const side: V = [-out[2], 0, out[0]];
			// On through its middle, nearly to the far side.
			const far = length(flat) + wide * 0.45;
			const bow = (random() - 0.5) * 0.22 * far;
			const steps = Math.max(3, Math.round(far / step));
			let node = root;
			for (let i = 1; i <= steps; i++) {
				const f = i / steps;
				const p = add(
					add(base, out, f * far),
					side,
					Math.sin(f * Math.PI * 1.6) * bow,
				);
				// It comes off level, is bent down, and rises again a little under its shelf: the further out it goes the more.
				const y =
					mix(base[1], middle[1] - high * 0.3, smooth(0, 0.75, f)) +
					far * (0.09 * f * f - 0.1 * Math.sin(clamp(f * 1.3) * Math.PI));
				node = put([p[0], y, p[2]], node, own < 0 ? undefined : own, i === 1);
				if (own < 0) {
					own = node;
					roots.set(own, root);
				}
				if (Math.hypot(p[0] - middle[0], p[2] - middle[2]) < wide * 0.75)
					bearing.push(node);
			}
		}
		// The twigs' ends vie for the free space until none is left (Runions, Lane and Prusinkiewicz 2007).
		let free = spaceIn(shelf, step, random);
		const twigs = [...bearing];
		for (let season = 0; season < SEASONS && free.length; season++) {
			const pull = new Map<number, V>();
			for (const p of free) {
				let nearest = -1;
				let least = Number.POSITIVE_INFINITY;
				for (const n of twigs) {
					const off = length(sub(p, at[n]!));
					if (off < least) [nearest, least] = [n, off];
				}
				pull.set(
					nearest,
					add(pull.get(nearest) ?? [0, 0, 0], unit(sub(p, at[nearest]!))),
				);
			}
			const from = twigs.length;
			for (const [n, way] of pull) {
				// (Its first way is partly that of what bears it.)
				const before = parent[n]!;
				const on =
					next[n]! < 0 || before < 0
						? way
						: add(unit(way), unit(sub(at[n]!, at[before]!)), ONWARD);
				const level = unit([on[0], on[1] * LEVEL, on[2]]);
				const twig = put(
					add(at[n]!, scale(level, step)),
					n,
					own < 0 ? undefined : own,
				);
				// (The topmost shelf has no limb: its first twig that is not the trunk itself stands for one.)
				if (own < 0 && order[twig]) own = twig;
				twigs.push(twig);
			}
			const born = twigs.slice(from);
			const left = free.filter((p) =>
				born.every((n) => length(sub(p, at[n]!)) > step * TAKEN),
			);
			// (What none of them came any nearer to stays free.)
			if (left.length === free.length && season > 6) break;
			free = left;
		}
	}

	const { radius, exponent } = pipes(habit, parent, order, at.length);
	// A gardener's tree is old for its size: its trunk stays stout up to its top, and its limbs slender beside that.
	const foot = habit.girth * height;
	for (let i = 0; i <= parts; i++)
		radius[i] = Math.max(radius[i]!, foot * (1 - TAPER * (i / parts)));
	for (let n = parts + 1; n < at.length; n++) {
		const root = roots.get(limb[n]!);
		if (root !== undefined)
			radius[n] = Math.min(radius[n]!, radius[root]! * LIMB);
	}
	return {
		at,
		parent,
		next,
		order,
		limb,
		radius,
		along,
		count,
		exponent,
		height,
	};
}
