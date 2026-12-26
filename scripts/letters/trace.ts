/**
 * Finds the strokes that a letter was written with: the lines down the middle of its ink, thinned to one dot wide, and
 * joined up again where one goes on straight through another. Places are dots of the picture that the ink is given in.
 */

/** Where it goes, and how far the ink is from there to its edge. */
export type Dot = readonly [x: number, y: number, half: number];
type P = readonly [x: number, y: number];
type Node = {
	x: number;
	y: number;
	round: number;
	/** A dot with nothing round it. */
	alone: boolean;
};
type Edge = { a: number; b: number; path: P[] };
/** An edge as it leaves one of its nodes. */
type End = { edge: Edge; from: "a" | "b" };

const ROUND = [
	[0, -1],
	[1, -1],
	[1, 0],
	[1, 1],
	[0, 1],
	[-1, 1],
	[-1, 0],
	[-1, -1],
] as const;
/** A line that leaves a crossing so nearly straight ahead goes on as the same stroke: the cosine of how it turns. */
const STRAIGHT = 0.72;

/** Metres would be too many words: how many dots it is from each to the nearest without ink. */
function distances(ink: Uint8Array, side: number) {
	const far = Float64Array.from(ink, (it) => (it ? 1e9 : 0));
	const from = new Float64Array(side);
	const [low, at] = [new Int32Array(side), new Float64Array(side + 1)];
	const pass = (first: number, step: number) => {
		let some = false;
		for (let i = 0; i < side; i++)
			some = (from[i] = far[first + i * step]!) > 0 || some;
		if (!some) return;
		const meet = (q: number, p: number) =>
			(from[q]! + q * q - from[p]! - p * p) / (2 * (q - p));
		let k = 0;
		low[0] = 0;
		at[0] = -Infinity;
		at[1] = Infinity;
		for (let q = 1; q < side; q++) {
			while (meet(q, low[k]!) <= at[k]!) k--;
			at[k + 1] = meet(q, low[k]!);
			low[++k] = q;
			at[k + 1] = Infinity;
		}
		k = 0;
		for (let q = 0; q < side; q++) {
			while (at[k + 1]! < q) k++;
			far[first + q * step] = (q - low[k]!) ** 2 + from[low[k]!]!;
		}
	};
	for (let x = 0; x < side; x++) pass(x, side);
	for (let y = 0; y < side; y++) pass(y * side, 1);
	return far.map(Math.sqrt);
}

const dotsOf = (ink: Uint8Array) => {
	const all: number[] = [];
	for (let i = 0; i < ink.length; i++) if (ink[i]) all.push(i);
	return all;
};
/** Takes ink away from its edges until lines one dot wide are left (Zhang and Suen's way). */
function thinned(ink: Uint8Array, side: number) {
	const left = Uint8Array.from(ink);
	const steps = ROUND.map(([x, y]) => y * side + x);
	const own = new Uint8Array(8);
	const look = (i: number) => {
		let many = 0;
		for (let k = 0; k < 8; k++) many += own[k] = left[i + steps[k]!]!;
		return many;
	};
	let inked = dotsOf(left);
	for (let changed = true; changed;) {
		changed = false;
		for (const second of [false, true]) {
			const gone = inked.filter((i) => {
				const many = look(i);
				if (many < 2 || many > 6) return false;
				let begins = 0;
				for (let k = 0; k < 8; k++) if (!own[k] && own[(k + 1) & 7]) begins++;
				if (begins !== 1) return false;
				// (Above, to the right, below and to the left of it.)
				return second
					? !(own[0] && own[6] && (own[2] || own[4]))
					: !(own[2] && own[4] && (own[0] || own[6]));
			});
			if (!gone.length) continue;
			changed = true;
			for (const i of gone) left[i] = 0;
			inked = inked.filter((i) => left[i]);
		}
	}
	// What is not needed to hold it together, at its steps.
	for (const i of inked) {
		if (look(i) < 2) continue;
		let parts = 0;
		for (let k = 0; k < 8; k += 2)
			if (!own[k] && (own[(k + 1) % 8] || own[(k + 2) % 8])) parts++;
		if (parts === 1) left[i] = 0;
	}
	return left;
}

const middle = (all: readonly number[]) =>
	all.toSorted((a, b) => a - b)[all.length >> 1] ?? 1;
const between = ([a, b]: P, [c, d]: P) => Math.hypot(c - a, d - b);

/** The lines as edges from node to node: a node is where one ends or where more than two meet. */
function graph(bone: Uint8Array, side: number, far: Float64Array) {
	const steps = ROUND.map(([x, y]) => y * side + x);
	const near = (i: number) => steps.map((s) => i + s).filter((j) => bone[j]);
	const all = dotsOf(bone);
	const place = (i: number): P => [i % side, Math.floor(i / side)];
	const node = new Map<number, number>();
	const nodes: Node[] = [];
	const dots: number[][] = [];
	for (const i of all) {
		const many = near(i).length;
		if (node.has(i) || many === 2) continue;
		const own = [i];
		node.set(i, nodes.length);
		// (Where lines meet there may be a few such dots side by side.)
		if (many > 2)
			for (const dot of own)
				for (const j of near(dot))
					if (!node.has(j) && near(j).length > 2) {
						node.set(j, nodes.length);
						own.push(j);
					}
		const [xs, ys] = [0, 1].map((k) => own.map((j) => place(j)[k]!)) as [
			number[],
			number[],
		];
		const mean = (of: number[]) => of.reduce((s, v) => s + v, 0) / of.length;
		nodes.push({
			x: mean(xs),
			y: mean(ys),
			round: Math.max(...own.map((j) => far[j]!)),
			alone: many === 0,
		});
		dots.push(own);
	}
	const edges: Edge[] = [];
	const used = new Set<number>();
	const beside = new Set<string>();
	for (const [a, own] of dots.entries())
		for (const i of own)
			for (const j of near(i)) {
				const there = node.get(j);
				if (there === a || used.has(j)) continue;
				if (there !== undefined) {
					const both = `${Math.min(a, there)} ${Math.max(a, there)}`;
					if (!beside.has(both)) edges.push({ a, b: there, path: [] });
					beside.add(both);
					continue;
				}
				const path: P[] = [];
				let [before, now, b] = [i, j, a];
				for (;;) {
					used.add(now);
					path.push(place(now));
					const next = near(now).filter((q) => q !== before);
					const end = next.find(
						(q) => node.has(q) && (node.get(q) !== a || path.length > 2),
					);
					if (end !== undefined) b = node.get(end)!;
					const on = next.find((q) => !node.has(q) && !used.has(q));
					if (end !== undefined || on === undefined) break;
					[before, now] = [now, on];
				}
				edges.push({ a, b, path });
			}
	// Rings with nothing on them.
	for (const i of all) {
		if (used.has(i) || node.has(i)) continue;
		const path: P[] = [];
		for (let now: number | undefined = i; now !== undefined;) {
			used.add(now);
			path.push(place(now));
			now = near(now).find((q) => !used.has(q) && !node.has(q));
		}
		const [x, y] = path[0]!;
		nodes.push({ x, y, round: 1, alone: false });
		edges.push({ a: nodes.length - 1, b: nodes.length - 1, path });
	}
	return { nodes, edges, half: Math.max(3, middle(all.map((i) => far[i]!))) };
}

/** Takes off what thinning leaves at corners, and makes one crossing of two close by. */
function mended(nodes: Node[], all: Edge[], half: number) {
	let edges = all;
	const at = (k: number): P => [nodes[k]!.x, nodes[k]!.y];
	const long = ({ a, b, path }: Edge) => {
		const way = [at(a), ...path, at(b)];
		return way.reduce(
			(sum, p, i) => sum + (i ? between(way[i - 1]!, p) : 0),
			0,
		);
	};
	const meet = (k: number) =>
		edges.reduce((n, { a, b }) => n + Number(a === k) + Number(b === k), 0);
	const next = () =>
		edges.find((edge) => {
			const { a, b } = edge;
			const [m, n] = [meet(a), meet(b)];
			if (a === b || Math.max(m, n) < 3) return false;
			return Math.min(m, n) === 1
				? long(edge) < nodes[m === 1 ? b : a]!.round * 1.35
				: Math.min(m, n) > 2 && long(edge) < half * 1.7;
		});
	for (let edge = next(); edge; edge = next()) {
		const { a, b } = edge;
		const spur = Math.min(meet(a), meet(b)) === 1;
		edges = edges.filter((it) => it !== edge);
		if (spur) continue;
		const [one, other] = [nodes[a]!, nodes[b]!];
		nodes[a] = {
			x: (one.x + other.x) / 2,
			y: (one.y + other.y) / 2,
			round: Math.max(one.round, other.round),
			alone: false,
		};
		for (const it of edges) {
			if (it.a === b) it.a = a;
			if (it.b === b) it.b = a;
		}
	}
	return edges;
}

/** Which end goes on as which, where edges meet: those that are the straightest together, first. */
function mates(nodes: readonly Node[], edges: readonly Edge[], half: number) {
	const found = new Map<Edge, { a?: End; b?: End }>(
		edges.map((it) => [it, {}]),
	);
	const wayOf = ({ edge, from }: End): P => {
		const [here, there] = [edge[from], edge[from === "a" ? "b" : "a"]].map(
			(k): P => [nodes[k]!.x, nodes[k]!.y],
		) as [P, P];
		const path = from === "a" ? edge.path : edge.path.toReversed();
		const past = (d: number) => path.find((p) => between(p, here) >= d);
		const to = past(half * 3.5) ?? path.at(-1) ?? there;
		const by = past(half * 1.2) ?? here;
		const from1 = by === to ? here : by;
		const d = between(from1, to) || 1;
		return [(to[0] - from1[0]) / d, (to[1] - from1[1]) / d];
	};
	for (const k of nodes.keys()) {
		const ends = edges.flatMap((edge) =>
			(["a", "b"] as const)
				.filter((from) => edge[from] === k)
				.map((from): End => ({ edge, from })),
		);
		const ways = ends.map(wayOf);
		const pairs = ends.flatMap((_, i) =>
			ends.slice(i + 1).map((_, j) => {
				const [[a, b], [c, d]] = [ways[i]!, ways[i + 1 + j]!];
				return { i, j: i + 1 + j, cos: a * c + b * d };
			}),
		);
		const done = new Set<number>();
		for (const { i, j, cos } of pairs.toSorted((a, b) => a.cos - b.cos)) {
			if (done.has(i) || done.has(j)) continue;
			if (ends.length > 2 && cos > -STRAIGHT) break;
			done.add(i).add(j);
			const [one, other] = [ends[i]!, ends[j]!];
			found.get(one.edge)![one.from] = other;
			found.get(other.edge)![other.from] = one;
		}
	}
	return ({ edge, from }: End) => found.get(edge)![from];
}

/** In steps of the same length, and without the stairs of the dots; its ends stay. */
function eased(path: readonly P[], half: number): P[] {
	const STEP = 1.5;
	const even: P[] = [path[0]!];
	let left = STEP;
	for (const [i, to] of path.entries()) {
		let from = path[i - 1];
		if (!from) continue;
		for (let d = between(from, to); d >= left; d = between(from, to)) {
			const t = left / d;
			from = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
			even.push(from);
			left = STEP;
		}
		left -= between(from, to);
	}
	even.push(path.at(-1)!);
	const reach = Math.max(1, Math.round((half * 0.45) / STEP));
	let now = even;
	for (let k = 0; k < 3; k++)
		now = now.map((_, i): P => {
			const r = Math.min(reach, i, now.length - 1 - i);
			let [x, y] = [0, 0];
			for (let j = i - r; j <= i + r; j++) {
				x += now[j]![0];
				y += now[j]![1];
			}
			return [x / (2 * r + 1), y / (2 * r + 1)];
		});
	return now;
}
/** As few of the places as keep it no further off than `off` (Douglas and Peucker's way). */
function fewer(path: readonly P[], off: number): readonly P[] {
	const [a, b] = [path[0]!, path.at(-1)!];
	const d = between(a, b);
	let [most, at] = [0, 0];
	for (let i = 1; i < path.length - 1; i++) {
		const [x, y] = path[i]!;
		const t = d
			? ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / d ** 2
			: 0;
		const s = Math.min(1, Math.max(0, t));
		const far = between(
			[x, y],
			[a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s],
		);
		if (far > most) [most, at] = [far, i];
	}
	return most <= off
		? [a, b]
		: [
				...fewer(path.slice(0, at + 1), off).slice(0, -1),
				...fewer(path.slice(at), off),
			];
}

/** A stroke for each blot of ink that none goes through: a small dot is thinned away to nothing. It is as long as the blot, less how thick that is. */
function forgotten(
	ink: Uint8Array,
	side: number,
	far: Float64Array,
	found: readonly (readonly P[])[],
): P[][] {
	const blot = new Int32Array(ink.length);
	const blots: number[][] = [];
	for (const first of dotsOf(ink)) {
		if (blot[first]) continue;
		const own = [first];
		blots.push(own);
		blot[first] = blots.length;
		for (const i of own)
			for (const [x, y] of ROUND) {
				const j = i + y * side + x;
				if (!ink[j] || blot[j]) continue;
				blot[j] = blots.length;
				own.push(j);
			}
	}
	const known = new Set(
		found.flat().map(([x, y]) => blot[Math.round(y) * side + Math.round(x)]),
	);
	const place = (i: number): P => [i % side, Math.floor(i / side)];
	return blots
		.filter((_, i) => !known.has(i + 1))
		.map((own) => {
			const furthest = (from: P) =>
				own
					.map(place)
					.reduce((a, b) => (between(from, b) > between(from, a) ? b : a));
			const thick = Math.max(...own.map((i) => far[i]!));
			const a = furthest(place(own[0]!));
			const b = furthest(a);
			const less = Math.min(0.45, thick / Math.max(1, between(a, b)));
			const along = (t: number): P => [
				a[0] + (b[0] - a[0]) * t,
				a[1] + (b[1] - a[1]) * t,
			];
			return [along(less), along(1 - less)];
		});
}

/** The strokes, about as a hand would write them: from above and from the left. The order is a guess. */
export function strokesOf(ink: Uint8Array, side: number): Dot[][] {
	const far = distances(ink, side);
	const { nodes, edges: rough, half } = graph(thinned(ink, side), side, far);
	const edges = mended(nodes, rough, half);
	const mate = mates(nodes, edges, half);
	const meet = (k: number) =>
		edges.reduce((n, { a, b }) => n + Number(a === k) + Number(b === k), 0);
	const thick = ([x, y]: P) => {
		let most = 0;
		for (const v of [-1, 0, 1])
			for (const u of [-1, 0, 1])
				most = Math.max(
					most,
					far[(Math.round(y) + v) * side + Math.round(x) + u] ?? 0,
				);
		return most;
	};
	const done = new Set<Edge>();
	const found: P[][] = [];
	const follow = (start: End) => {
		const first = nodes[start.edge[start.from]]!;
		const path: P[] = [[first.x, first.y]];
		for (let now: End | undefined = start; now && !done.has(now.edge);) {
			const { edge, from }: End = now;
			done.add(edge);
			const other = from === "a" ? "b" : "a";
			const ends = [edge.a, edge.b].map((k) => ({
				...nodes[k]!,
				many: meet(k),
			}));
			// (Where lines meet, thinning bends them toward each other: that bit is left out.)
			const straight = edge.path.filter((p) =>
				ends.every(
					({ x, y, round, many }) =>
						many < 3 || between(p, [x, y]) >= round * 1.15,
				),
			);
			path.push(...(from === "a" ? straight : straight.toReversed()));
			const next: End | undefined = mate({ edge, from: other });
			const end = nodes[edge[other]]!;
			if (!next || done.has(next.edge) || meet(edge[other]) < 3)
				path.push([end.x, end.y]);
			now = next;
		}
		if (path.length > 1) found.push([...fewer(eased(path, half), half * 0.3)]);
	};
	for (const edge of edges)
		for (const from of ["a", "b"] as const)
			if (!done.has(edge) && !mate({ edge, from })) follow({ edge, from });
	for (const edge of edges) if (!done.has(edge)) follow({ edge, from: "a" });
	for (const { x, y, alone } of nodes)
		if (alone)
			found.push([
				[x - 1, y],
				[x + 1, y],
			]);
	found.push(...forgotten(ink, side, far, found));
	const first = ([it]: readonly Dot[]) => it![1] + it![0] * 0.6;
	return found
		.map((path) => {
			const [a, b] = path[0]!;
			const [c, d] = path.at(-1)!;
			const back = Math.abs(d - b) > 0.55 * Math.abs(c - a) ? d < b : c < a;
			return (back ? path.toReversed() : path).map((p): Dot => [
				...p,
				thick(p),
			]);
		})
		.toSorted((one, other) => first(one) - first(other));
}
