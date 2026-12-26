/** Ways from each place in a room to each other one, round what stands there and round whoever may stand at the others. */
import { boundsOf, type P } from "../algorithms/rooms";
import type { Way } from "../play";

/** (Asked for so often that `Math.hypot` would be felt.) */
const gap = (a: P, b: P) => {
	const [x, z] = [b[0] - a[0], b[1] - a[1]];
	return Math.sqrt(x * x + z * z);
};
/** Metres from one place that is looked at to the next. */
const CELL = 0.08;
/** Metres from the middle of whoever walks to what stands there, and to whoever stands. */
const BODY = 0.27;
const OTHERS = 0.64;
/** Metres round where one sets out and comes to in which one may be nearer to what stands there. */
const LEAVING = 0.5;
/** Where two go by each other, each keeps so far to the left, and gets there in so many metres (../play/passing.ts). */
const ASIDE = 0.29;
const GETS = 0.8;
/** Metres behind the top of steps and before their foot from where on one goes straight up them. */
const [BEHIND, BEFORE] = [0.45, 0.65];

type Leg = { a: string; b: string; line: P[] };
type Bowed = { of: Leg; room: number; line: P[] };
const long = (line: readonly P[]) =>
	line.slice(1).reduce((sum, at, i) => sum + gap(line[i]!, at), 0);

/** The nearest first. */
function createQueue() {
	const [fars, cells]: [number[], number[]] = [[], []];
	return {
		put(far: number, cell: number) {
			let i = fars.length;
			for (; i; i = (i - 1) >> 1) {
				const over = (i - 1) >> 1;
				if (fars[over]! <= far) break;
				fars[i] = fars[over]!;
				cells[i] = cells[over]!;
			}
			fars[i] = far;
			cells[i] = cell;
		},
		next(): number | undefined {
			const first = cells[0];
			const [far, cell] = [fars.pop(), cells.pop()];
			const many = fars.length;
			if (far === undefined || cell === undefined || !many) return first;
			let i = 0;
			for (let k = 1; k < many; k = 2 * i + 1) {
				if (k + 1 < many && fars[k + 1]! < fars[k]!) k++;
				if (fars[k]! >= far) break;
				fars[i] = fars[k]!;
				cells[i] = cells[k]!;
				i = k;
			}
			fars[i] = far;
			cells[i] = cell;
			return first;
		},
	};
}

/**
 * `free`: metres from a place to the nearest of what stands there, less than 0 outside the room. `wide`: with room for two to
 * go by each other all along each. `bows`: only if there were room to make each longer that is shorter past a third place. (It
 * is not made so: whoever walks takes the way between two places wherever there is one. But where the places of a room are
 * goes by this, and works have been made for them.) Nothing, if there is some place that one does not get to.
 *
 * `steps`: where there are some, from and to along x and along z, with their foot in front. One goes straight up them: whoever goes aslant has a foot on each of two.
 */
export function waysOf(
	marks: Readonly<Record<string, { at: P }>>,
	outline: readonly P[],
	free: (at: P) => number,
	{
		wide = false,
		bows = false,
		steps,
	}: {
		wide?: boolean;
		bows?: boolean;
		steps?: { x: P; z: P } | undefined;
	} = {},
): Way[] | undefined {
	const onSteps = ([x, z]: P, round = 0) =>
		!!steps &&
		x > steps.x[0] &&
		x < steps.x[1] &&
		z > steps.z[0] - BEHIND * round &&
		z < steps.z[1] + BEFORE * round;
	const { left, right, back, front } = boundsOf(outline);
	const [nx, nz] = [
		Math.ceil((right - left) / CELL),
		Math.ceil((front - back) / CELL),
	];
	const placeOf = (cell: number): P => [
		left + ((cell % nx) + 0.5) * CELL,
		back + (Math.floor(cell / nx) + 0.5) * CELL,
	];
	const cellOf = ([x, z]: P) =>
		Math.floor((z - back) / CELL) * nx + Math.floor((x - left) / CELL);
	// (Most ways are straight, and most of the floor is never asked for.)
	const known = new Float64Array(nx * nz).fill(Number.NaN);
	const room = (cell: number) => {
		const own = known[cell]!;
		return Number.isNaN(own) ? (known[cell] = free(placeOf(cell))) : own;
	};
	const names = Object.keys(marks);
	/** The shortest way there, as places close to one another. */
	const found = (from: P, to: P, others: readonly P[]): P[] | undefined => {
		const may = (at: P, open: number) => {
			const end = Math.min(gap(at, from), gap(at, to));
			const more = wide ? ASIDE * Math.min(1, end / GETS) : 0;
			if (open < BODY + more)
				if (end > LEAVING || open < 0.12 + end * 0.3) return false;
			for (const it of others) if (gap(at, it) < OTHERS + more) return false;
			return true;
		};
		const clear = (a: P, b: P) => {
			const many = Math.ceil(gap(a, b) / 0.05);
			const aslant = a[0] !== b[0];
			for (let k = 1; k < many; k++) {
				const at = mix(a, b, k / many);
				if (aslant && onSteps(at, 1)) return false;
				if (!may(at, free(at))) return false;
			}
			return true;
		};
		if (clear(from, to)) return [from, to];
		const [start, end] = [cellOf(from), cellOf(to)];
		const far = new Float64Array(nx * nz).fill(Infinity);
		const done = new Uint8Array(nx * nz);
		const before = new Int32Array(nx * nz).fill(-1);
		const queue = createQueue();
		far[start] = 0;
		queue.put(0, start);
		for (;;) {
			const here = queue.next();
			if (here === undefined) return undefined;
			if (here === end) break;
			if (done[here]) continue;
			done[here] = 1;
			const x = here % nx;
			for (let dz = -1; dz <= 1; dz++)
				for (let dx = -1; dx <= 1; dx++) {
					const next = here + dz * nx + dx;
					if (x + dx < 0 || x + dx >= nx || next < 0 || next >= nx * nz)
						continue;
					if (done[next]) continue;
					if (next !== end && room(next) < 0) continue;
					const at = placeOf(next);
					if (dx && onSteps(at, 1)) continue;
					if (next !== end && !may(at, room(next))) continue;
					// (Rather a hand's breadth further off what stands there than right along it.)
					const more =
						(dx && dz ? Math.SQRT2 : 1) *
						CELL *
						(1 + Math.max(0, 0.45 - room(next)) * 0.6);
					if (far[here]! + more >= far[next]!) continue;
					far[next] = far[here]! + more;
					before[next] = here;
					queue.put(far[next]! + gap(at, to), next);
				}
		}
		const line: P[] = [to];
		for (let c = before[end]!; c !== start && c >= 0; c = before[c]!)
			line.push(placeOf(c));
		line.push(from);
		line.reverse();
		// Drawn tight: only its corners stay.
		const tight: P[] = [from];
		for (let i = 0; i < line.length - 1;) {
			let k = line.length - 1;
			while (k > i + 1 && !clear(line[i]!, line[k]!)) k--;
			tight.push(line[k]!);
			i = k;
		}
		return tight;
	};
	const legs = new Map<string, Leg>();
	for (const [i, a] of names.entries())
		for (const b of names.slice(i + 1)) {
			const others = names.filter((it) => it !== a && it !== b);
			const line = found(
				marks[a]!.at,
				marks[b]!.at,
				others.map((it) => marks[it]!.at),
			);
			if (!line) return undefined;
			legs.set(`${a} ${b}`, { a, b, line });
		}
	const past = (at: P, but: Leg) =>
		Math.min(
			free(at),
			...names
				.filter((it) => it !== but.a && it !== but.b)
				.map((it) => gap(marks[it]!.at, at) - PAST),
		);
	/** As they are walked, with their corners cut; if there is room for all of them. */
	const walked = (all: ReadonlyMap<string, Leg>): Leg[] | undefined => {
		const own = [...all.values()].flatMap(({ a, b, line }) => {
			const others = names.filter((it) => it !== a && it !== b);
			const fine = (at: P) =>
				others.every((it) => gap(marks[it]!.at, at) >= TOUCH) &&
				(free(at) >= LEAST ||
					Math.min(gap(marks[a]!.at, at), gap(marks[b]!.at, at)) < LEAVING);
			const straight = (at: P, i: number, all: readonly P[]) =>
				!i || !onSteps(at) || Math.abs(at[0] - all[i - 1]![0]) < 1e-6;
			const cut = CUTS.map((it) => held(line, it)).find((it) =>
				course(it).every((...at) => fine(at[0]) && straight(...at)),
			);
			return cut ? [{ a, b, line: cut }] : [];
		});
		return own.length < all.size ? undefined : own;
	};
	if (bows) {
		const longer = new Map([...legs].map(([key, leg]) => [key, { ...leg }]));
		if (!bowed(names, longer, past) || !walked(longer)) return undefined;
	}
	const walks = walked(legs);
	if (!walks) return undefined;
	return walks.map(({ a, b, line }) => ({
		between: [a, b],
		...(line.length > 2 && {
			by: line
				.slice(1, -1)
				.map(([x, z]): P => [
					Math.round(x * 1000) / 1000,
					Math.round(z * 1000) / 1000,
				]),
		}),
	}));
}

/** Metres between two of whom one goes by while the other stands. */
const TOUCH = 0.52;
/** Whoever walks cuts corners by as much as the first of these (../../play/ways.ts), and by less where there is no room for that. */
const CUTS = [0.6, 0.36, 0.2, 0.1] as const;
const mix = (a: P, b: P, t: number): P => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
];
/** The same line with places on it before and after its corners, for these to be cut by no more than that. */
function held(line: readonly P[], cut: number): P[] {
	return line.flatMap((at, i) => {
		const next = line[i + 1];
		if (!next) return [at];
		const far = gap(at, next);
		if (far <= 4 * cut) return [at];
		const [a, b] = [(2 * cut) / far, 1 - (2 * cut) / far];
		return [
			at,
			...(i ? [mix(at, next, a)] : []),
			...(i < line.length - 2 ? [mix(at, next, b)] : []),
		];
	});
}
/** Where whoever walks along a line comes by, its corners cut. */
function course(line: readonly P[]): P[] {
	const out: P[] = [];
	const straight = (a: P, b: P) => {
		const many = Math.max(1, Math.ceil(gap(a, b) / 0.1));
		for (let i = 0; i <= many; i++) out.push(mix(a, b, i / many));
	};
	let from = line[0]!;
	for (const [i, corner] of line.entries()) {
		const [before, after] = [line[i - 1], line[i + 1]];
		if (!before || !after) continue;
		const [into, off] = [gap(before, corner), gap(corner, after)];
		const cut = Math.min(CUTS[0], into / 2, off / 2);
		const a = mix(corner, before, cut / into);
		const b = mix(corner, after, cut / off);
		straight(from, a);
		for (const t of [0.25, 0.5, 0.75])
			out.push(mix(mix(a, corner, t), mix(corner, b, t), t));
		from = b;
	}
	straight(from, line.at(-1)!);
	return out;
}
/** A step aside goes no nearer than this to whoever stands there, and what stands there is so far from it at the least. */
const PAST = 0.34;
const LEAST = 0.2;
/**
 * Whether there is room to make the ways by a third place a little longer, where one would get there no later through it, and
 * through whoever stands there.
 */
function bowed(
	names: readonly string[],
	legs: ReadonlyMap<string, Leg>,
	free: (at: P, but: Leg) => number,
) {
	const leg = (a: string, b: string) =>
		legs.get(`${a} ${b}`) ?? legs.get(`${b} ${a}`)!;
	for (let round = 0, again = true; again && round < 40; round++) {
		again = false;
		for (const [i, a] of names.entries())
			for (const c of names.slice(i + 1))
				for (const b of names) {
					if (b === a || b === c) continue;
					const [one, two] = [leg(a, b), leg(b, c)];
					const lacks =
						long(leg(a, c).line) - long(one.line) - long(two.line) + 0.03;
					if (lacks <= 0) continue;
					const [first, second] = [one, two].map((it) => ({
						of: it,
						...bow(it.line, lacks, (at) => free(at, it)),
					})) as [Bowed, Bowed];
					const better = first.room >= second.room ? first : second;
					if (better.room < LEAST) return false;
					better.of.line = better.line;
					again = true;
				}
	}
	return true;
}

/** So near to each other are the feet of a step aside. */
const FEET = 0.02;
/**
 * A way so much longer, and how much room there is for it: from the middle of its longest stretch it goes a little to
 * one side and back.
 */
function bow(line: readonly P[], by: number, free: (at: P) => number) {
	const far = line.slice(1).map((at, i) => gap(line[i]!, at));
	const most = far.indexOf(Math.max(...far));
	const [a, b] = [line[most]!, line[most + 1]!];
	const l = far[most]!;
	const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
	const out = Math.sqrt((by / 2 + FEET) ** 2 - FEET ** 2);
	const on = (along: number, aside: number): P => [
		(a[0] + b[0]) / 2 + ux * along - uz * aside,
		(a[1] + b[1]) / 2 + uz * along + ux * aside,
	];
	const [one, other] = [on(0, out), on(0, -out)];
	const tip = free(one) >= free(other) ? one : other;
	return {
		room: free(tip),
		line: [
			...line.slice(0, most + 1),
			on(-FEET, 0),
			tip,
			on(FEET, 0),
			...line.slice(most + 1),
		],
	};
}
