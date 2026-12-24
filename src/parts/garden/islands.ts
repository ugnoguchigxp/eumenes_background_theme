import { atOnce } from "../making";
import { noise2 } from "../value-noise";
import { clamp, mix, smooth } from "../vector";
import { outside } from "./rim";
import { court } from "./kinds";
import { offShore, riseAt } from "./shore";
import type { Group, Stone } from "./stones";

/** Moss round the stones: metres of it past them, here more and there less, round a tree's middle, and how gently neighbours' outlines run together. */
const MARGIN = [0.11, 0.31] as const;
const ROUND_TREE = 0.75;
const GENTLE = 0.55;
/** The rake keeps so far from the stones, and rounds off what is hollow in their outline: its rings stay even where the moss does not. */
const CLEAR = 0.31;
const EVEN = 1.1;
/** How far one island's moss may reach past its stones, or past its tree's round. */
const REACH = MARGIN[1] + EVEN / 4;

/** How far it is to a stone's foot: to a line as long as it is longer than thick, less half its thickness. */
function toStone(
	{ right, away, wide, thick, turn }: Stone,
	x: number,
	y: number,
) {
	const [c, s] = [Math.cos(turn), Math.sin(turn)];
	const [dx, dy] = [x - right, y - away];
	const along = dx * c + dy * s;
	const across = dy * c - dx * s;
	const half = Math.max(0, wide - thick) / 2;
	return (
		Math.hypot(along - clamp(along, -half, half), across) -
		Math.min(wide, thick) / 2
	);
}
/** The lesser of two, going over gently from one to the other where they differ by less than `over`. */
function lesser(a: number, b: number, over: number) {
	const h = Math.max(over - Math.abs(a - b), 0) / over;
	return Math.min(a, b) - h * h * over * 0.25;
}
/** How far the moss goes past the stones there: it has crept out in some places and died back in others. */
const margin = (x: number, y: number) =>
	mix(
		...MARGIN,
		clamp(0.5 + 1.5 * (noise2(x * 1.3, y * 1.3, 31) - 0.5)) * 0.75 +
			0.25 * noise2(x * 3.7, y * 3.7, 37),
	);
/** Further off than this from all of them the sand does not know of the islands. */
export const FAR = 1.5;
/** Metres to the group's edge of moss at `x`, `y` of the court's axes, less than 0 on it. */
function toMoss(
	{ stones, right, away, tree, shore, heap }: Group,
	x: number,
	y: number,
) {
	// (None grows on a heap of sand: what is told is how far its foot is.)
	if (heap) return Math.max(1e-3, Math.hypot(x - right, y - away) - heap.foot);
	let own = shore
		? offShore(shore, x, y, FAR) + CLEAR
		: Number.POSITIVE_INFINITY;
	if (tree) {
		const uneven = noise2(x * 1.6 + 9, y * 1.6, 41) - 0.5;
		own = Math.hypot(x - right, y - away) - ROUND_TREE + 0.4 * uneven;
	}
	for (const stone of stones) own = lesser(own, toStone(stone, x, y), GENTLE);
	return own - margin(x, y);
}
/** Metres to where the group's rings begin, as the rake goes about it: past the moss all round. */
function toRings(
	{ stones, right, away, tree, shore, heap }: Group,
	x: number,
	y: number,
) {
	if (heap) return Math.hypot(x - right, y - away) - heap.foot - 0.12;
	let own = tree
		? Math.hypot(x - right, y - away) - ROUND_TREE
		: shore
			? offShore(shore, x, y, FAR) + CLEAR
			: Number.POSITIVE_INFINITY;
	for (const stone of stones) own = lesser(own, toStone(stone, x, y), EVEN);
	return own - CLEAR;
}
/** The same from the nearest group. */
export const fromRings = (groups: readonly Group[], x: number, y: number) =>
	groups.reduce((least, group) => Math.min(least, toRings(group, x, y)), FAR);
/** Metres from the edge of the nearest moss, less than 0 on it, and `FAR` at the most. */
export const fromIslands = (groups: readonly Group[], x: number, y: number) =>
	groups.reduce((least, group) => Math.min(least, toMoss(group, x, y)), FAR);
/** Metres from the foot of the group's nearest stone or tree, less than 0 on it, and how much that one towers there: a low one less. */
export function toFoot(
	{ stones, right, away, tree }: Group,
	x: number,
	y: number,
) {
	let off = tree ? Math.hypot(x - right, y - away) - 0.12 : FAR;
	let tall = 1;
	for (const stone of stones) {
		const own = toStone(stone, x, y);
		if (own < off) [off, tall] = [own, clamp(stone.high / 0.6)];
	}
	return [Math.min(off, FAR), tall] as const;
}
/** The lowest that `ground` is round a stone's foot. */
function lowest(
	ground: (x: number, y: number) => number,
	{ right, away, wide, thick }: Stone,
) {
	let least = ground(right, away);
	const out = Math.min(wide, thick) / 2;
	for (let k = 0; k < 8; k++) {
		const way = (k * Math.PI) / 4;
		least = Math.min(
			least,
			ground(right + Math.cos(way) * out, away + Math.sin(way) * out),
		);
	}
	return least;
}
/** The ground of a group as it is once its stones are set: level round each of them, so far. */
const LEVEL = 0.55;
const grounds = new WeakMap<Group, (x: number, y: number) => number>();
export function groundOf(group: Group) {
	let own = grounds.get(group);
	if (own) return own;
	const { shore } = group;
	if (!shore) own = () => 0;
	else {
		const as = (x: number, y: number) =>
			riseAt(shore, offShore(shore, x, y, FAR), x, y);
		let set: (readonly [Stone, number])[] = [];
		const levelled = (x: number, y: number) => {
			let high = as(x, y);
			for (const [stone, foot] of set)
				if (Math.abs(stone.right - x) < LEVEL + stone.wide)
					high = mix(foot, high, smooth(0, LEVEL, toStone(stone, x, y)));
			return high;
		};
		// (Where two of them are close, both go by the one that stands lower: that is known after a few times.)
		for (let k = 0; k < 4; k++)
			set = group.stones
				.map((stone) => [stone, lowest(levelled, stone)] as const)
				.sort(([, a], [, b]) => b - a);
		own = levelled;
	}
	grounds.set(group, own);
	return own;
}
/** How high the ground is that a stone is set down on: beside a lower one, or on a slope, as low as it is anywhere round its foot. */
export const groundUnder = (group: Group, stone: Stone) =>
	group.shore ? lowest(groundOf(group), stone) : 0;
/** How high the ground outside of an open court begins: as its shore is there, or its sand. */
export function besideOf(groups: readonly Group[]) {
	const land = groups.find((group) => group.shore);
	if (!land) return () => 0;
	const ground = groundOf(land);
	const near = nearOf(land);
	return (x: number, y: number) => {
		const here = near(x);
		const off = toMoss(here, x, y);
		if (off > 0) return 0;
		const high = mossHigh(off, x, y, ...toFoot(here, x, y)) + ground(x, y);
		// (Behind kerbs it begins as low as the moss before them ends.)
		return land.shore!.closed
			? lesser(high, 0.03 + 0.4 * outside(x, y), 0.06)
			: high;
	};
}
/** From where to where a group's moss goes, and so far past it; a shore goes on to the kerbs. */
function boxOf(
	{ stones, right, away, tree, shore, heap }: Group,
	past: number,
) {
	const { side, sand } = court;
	if (shore) {
		// (Without kerbs there it goes a little way under the ground outside.)
		const on = shore.closed ? 0 : 0.3;
		return {
			west: -side - on,
			east: side + on,
			near: sand[0],
			far: sand[1] + on,
		};
	}
	const spans = stones.map(
		(stone) =>
			[stone.right, stone.away, Math.max(stone.wide, stone.thick) / 2] as const,
	);
	if (tree) spans.push([right, away, ROUND_TREE + 0.23]);
	if (heap) spans.push([right, away, heap.foot]);
	const more = REACH + past;
	return {
		west: Math.min(...spans.map(([x, , half]) => x - half)) - more,
		east: Math.max(...spans.map(([x, , half]) => x + half)) + more,
		near: Math.min(...spans.map(([, y, half]) => y - half)) - more,
		far: Math.max(...spans.map(([, y, half]) => y + half)) + more,
	};
}

/**
 * The group as it is to a place so far `right`: a shore has many stones, and those further off than any that is asked
 * about there are left out.
 */
function nearOf(group: Group): (right: number) => Group {
	if (!group.shore) return () => group;
	const far = FAR + CLEAR + EVEN;
	const known = new Map<number, Group>();
	return (right) => {
		const metre = Math.floor(right);
		let own = known.get(metre);
		if (!own) {
			const stones = group.stones.filter(
				(stone) =>
					Math.abs(stone.right - metre - 0.5) <
					far + 0.5 + Math.max(stone.wide, stone.thick) / 2,
			);
			known.set(metre, (own = { ...group, stones }));
		}
		return own;
	};
}

/** Metres to a place of the sheet that the sand is drawn by. */
const FINE = 0.04;
/**
 * That sheet over the court's sand: at each place how far it is to where the nearest island's rings begin, and which way
 * that lies, away from it, `right` and `away`; and, on the moss, how far the nearest foot of a stone or a tree is, 0.9 at
 * the most, or off it 1 and how far the moss is. It takes long: one may do something else each time it yields.
 */
export function* sheeting(
	groups: readonly Group[],
): Generator<void, { sheet: Float32Array; across: number; down: number }> {
	const { side, sand } = court;
	const [near, far] = sand;
	const across = Math.round((2 * side) / FINE);
	const down = Math.round((far - near) / FINE);
	const [dx, dy] = [(2 * side) / across, (far - near) / down];
	const off = new Float32Array(across * down).fill(FAR);
	const beside = new Float32Array(across * down).fill(1 + FAR);
	// (Only about an island is there anything to know.)
	for (const group of groups) {
		yield;
		const box = boxOf(group, FAR);
		const nearby = nearOf(group);
		const from = (at: number, step: number) =>
			Math.max(0, Math.floor(at / step));
		const until = (at: number, step: number, most: number) =>
			Math.min(most, Math.ceil(at / step));
		for (
			let j = from(box.near - near, dy);
			j < until(box.far - near, dy, down);
			j++
		) {
			// (A shore goes across the whole of it: too much for one time.)
			if (group.shore) yield;
			for (
				let i = from(box.west + side, dx);
				i < until(box.east + side, dx, across);
				i++
			) {
				const [x, y] = [(i + 0.5) * dx - side, near + (j + 0.5) * dy];
				const k = j * across + i;
				const here = nearby(x);
				off[k] = Math.min(off[k]!, toRings(here, x, y));
				const moss = toMoss(here, x, y);
				const own = moss > 0 ? 1 + moss : Math.min(0.9, toFoot(here, x, y)[0]);
				beside[k] = Math.min(beside[k]!, own);
			}
		}
	}
	yield;
	const sheet = new Float32Array(across * down * 4);
	for (let j = 0; j < down; j++)
		for (let i = 0; i < across; i++) {
			const k = j * across + i;
			const x = off[k + (i < across - 1 ? 1 : 0)]! - off[k - (i ? 1 : 0)]!;
			const y =
				off[k + (j < down - 1 ? across : 0)]! - off[k - (j ? across : 0)]!;
			const long = Math.hypot(x, y) || 1;
			sheet[k * 4] = off[k]!;
			sheet[k * 4 + 1] = x / long;
			sheet[k * 4 + 2] = y / long;
			sheet[k * 4 + 3] = beside[k]!;
		}
	return { sheet, across, down };
}
export const sheetOf = (groups: readonly Group[]) => atOnce(sheeting(groups));

/**
 * How high the moss is, `off` metres from its edge (less than 0 within): it rises from the sand with a round lip, lies
 * in cushions, and climbs to the stones, `foot` metres off and `tall` (0 to 1: a low one is not to drown in it).
 */
export function mossHigh(
	off: number,
	x: number,
	y: number,
	foot: number,
	tall: number,
) {
	if (off > 0) return -off * 0.8;
	const uneven = noise2(x * 2.3 + 40, y * 2.3 + 40, 5) - 0.5;
	const lip = 1 - Math.exp(off / 0.035);
	return (
		0.04 * lip +
		0.1 * smooth(0, 0.8, -off) * smooth(-0.1, 0.45, foot) * (1 + uneven) +
		0.07 * tall * lip * Math.exp(-Math.max(0, foot) / 0.22)
	);
}

/** Metres from corner to corner of the moss, on an island and on a shore. */
const GRID = 0.07;
const WIDER = 0.13;
/**
 * One island's moss, or a shore's, as a mesh: its corners `right`, up and `away`, and the triangles, seen from above.
 * One may do something else each time it yields.
 */
export function* mounding(
	group: Group,
): Generator<void, { places: [number, number, number][]; index: number[] }> {
	const { shore } = group;
	const grid = shore ? WIDER : GRID;
	const { west, east, near, far } = boxOf(group, grid);
	const across = Math.ceil((east - west) / grid);
	const down = Math.ceil((far - near) / grid);
	// (A shore ends at the kerbs, and not a little past them.)
	const [dx, dy] = shore
		? [(east - west) / across, (far - near) / down]
		: [grid, grid];
	const ground = groundOf(group);
	const nearby = nearOf(group);
	const highs: number[] = [];
	const offs: number[] = [];
	for (let j = 0; j <= down; j++) {
		if (shore && j % 2) yield;
		for (let i = 0; i <= across; i++) {
			const [x, y] = [west + i * dx, near + j * dy];
			const here = nearby(x);
			const off = fromIslands([here], x, y);
			const high = mossHigh(off, x, y, ...toFoot(here, x, y));
			offs.push(off);
			if (!shore || off > 0) highs.push(high);
			else if (!shore.closed) highs.push(high + ground(x, y));
			else {
				const kerb = Math.min(far - y, x - west, east - x);
				highs.push(lesser(high + ground(x, y), 0.05 + 0.4 * kerb, 0.06));
			}
		}
	}
	const places: [number, number, number][] = [];
	const number = new Map<number, number>();
	const index: number[] = [];
	const corner = (i: number, j: number) => {
		const k = j * (across + 1) + i;
		let own = number.get(k);
		if (own === undefined) {
			number.set(k, (own = places.length));
			places.push([west + i * dx, highs[k]!, near + j * dy]);
		}
		return own;
	};
	for (let j = 0; j < down; j++)
		for (let i = 0; i < across; i++) {
			const k = j * (across + 1) + i;
			const all = [k, k + 1, k + across + 1, k + across + 2];
			if (all.every((n) => offs[n]! > 0)) continue;
			const [a, b, c, d] = [
				corner(i, j),
				corner(i + 1, j),
				corner(i, j + 1),
				corner(i + 1, j + 1),
			];
			index.push(a, b, c, b, d, c);
		}
	return { places, index };
}
export const mound = (group: Group) => atOnce(mounding(group));
