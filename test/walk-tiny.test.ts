import { expect, test } from "bun:test";
import { createPile } from "../src/parts/household/pile";
import { randomOf } from "../src/parts/random";
import { buildRoom, partOf, partsOf } from "../src/themes/walk/tiny/build";
import {
	doorOut,
	skirtingOf,
	type RoomPlan,
} from "../src/themes/walk/tiny/house";
import {
	CLEAR,
	doorwayOf,
	GAP,
	LONG,
	MM,
	rooms,
	SETS,
	type Room,
} from "../src/themes/walk/tiny/kinds";
import {
	END,
	seasons,
	START,
	type Layout,
	type Put,
} from "../src/themes/walk/tiny/layout";
import { keysOf, openingsOf } from "../src/themes/walk/tiny/lights";
import { KEYS, PANES } from "../src/themes/walk/tiny/rays-glsl";
import { layers } from "../src/themes/walk/tiny/rooms";
import { household, planned } from "./tiny-house";

/** Every way that a room may be found. */
function found(room: Room, each: (layout: Layout, name: string) => void) {
	const after = [rooms[(rooms.indexOf(room) + 1) % rooms.length]!, room];
	for (let set = 0; set < SETS; set++)
		for (const next of after)
			for (const seed of [1, 2, 3, 4])
				each(
					layers[room]({
						random: randomOf(seed, set),
						set,
						out: doorwayOf(room, next).kind,
						season: seasons[seed % 4]!,
					}),
					`${room} ${set} to ${next}, ${seed}`,
				);
}
/** From a room's metres to the walk's. */
const plain = [32, 0, 0, 0, 0, 32, 0, 0, 0, 0, 32, 0, 0, 0, 0, 1];
type Corners = { position: Float32Array; index: Uint32Array };
/** How far a shape reaches either way, worked out once. */
const boxes = new WeakMap<Float32Array, readonly [number[], number[]]>();
function boxOf(position: Float32Array) {
	const known = boxes.get(position);
	if (known) return known;
	const [low, high] = [Array(3).fill(Infinity), Array(3).fill(-Infinity)] as [
		number[],
		number[],
	];
	for (let i = 0; i < position.length; i++) {
		low[i % 3] = Math.min(low[i % 3]!, position[i]!);
		high[i % 3] = Math.max(high[i % 3]!, position[i]!);
	}
	const box = [low, high] as const;
	boxes.set(position, box);
	return box;
}
/** Whether the box round a shape set down by `to` comes near where one walks at all. */
function isNear(position: Float32Array, to: ArrayLike<number>) {
	const [low, high] = boxOf(position);
	const reach = (k: number, of: (a: number, b: number) => number) =>
		[0, 1, 2].reduce(
			(sum, j) => sum + of(to[j * 4 + k]! * low[j]!, to[j * 4 + k]! * high[j]!),
			to[12 + k]!,
		);
	return (
		reach(0, Math.min) < CLEAR.half &&
		reach(0, Math.max) > -CLEAR.half &&
		reach(1, Math.min) < CLEAR.high &&
		reach(1, Math.max) > 0.1
	);
}
/** Whether a shape set down by `to` reaches into where one walks: how far in millimetres, if it does. */
function inTheWay({ position, index }: Corners, to: ArrayLike<number>) {
	const at = (i: number) => {
		const [x, y, z] = [
			position[i * 3]!,
			position[i * 3 + 1]!,
			position[i * 3 + 2]!,
		];
		return [0, 1, 2].map(
			(k) => to[k]! * x + to[k + 4]! * y + to[k + 8]! * z + to[k + 12]!,
		) as [number, number, number];
	};
	let deepest = 0;
	if (!isNear(position, to)) return deepest;
	for (let t = 0; t < index.length; t += 3) {
		const [a, b, c] = [at(index[t]!), at(index[t + 1]!), at(index[t + 2]!)];
		const [low, high] = [Math.min, Math.max].map((of) =>
			[0, 1, 2].map((k) => of(a[k]!, b[k]!, c[k]!)),
		) as [number[], number[]];
		if (low[0]! > CLEAR.half || high[0]! < -CLEAR.half) continue;
		if (high[1]! < 0.1 || low[1]! > CLEAR.high) continue;
		if (-high[2]! > (END - 8) * MM || -low[2]! < START * MM) continue;
		const rows = Math.ceil(
			Math.max(...[0, 1, 2].map((k) => high[k]! - low[k]!)) / 0.12,
		);
		for (let i = 0; i <= rows; i++)
			for (let j = 0; j <= rows - i; j++) {
				const [p, q] = [i / rows, j / rows];
				const [x, y, z] = [0, 1, 2].map(
					(k) => a[k]! + p * (b[k]! - a[k]!) + q * (c[k]! - a[k]!),
				) as [number, number, number];
				const inside = CLEAR.half - Math.abs(x);
				if (
					inside > 0 &&
					y > 0.1 &&
					y < CLEAR.high &&
					-z > START * MM &&
					-z < (END - 8) * MM
				)
					deepest = Math.max(deepest, inside / MM);
			}
	}
	return deepest;
}

test("nothing stands where one walks, in any room however it is found", () => {
	const wrong = new Set<string>();
	for (const room of rooms) {
		// (Most things stand in the same place however the room is found.)
		const seen = new Set<string>();
		found(room, (layout, name) => {
			for (const put of layout.puts) {
				const key = JSON.stringify(put);
				if (seen.has(key)) continue;
				seen.add(key);
				for (const { part, to } of partsOf(household[put.file], put)) {
					const deep = inTheWay(part, to);
					if (deep > 2)
						wrong.add(
							`${name.replace(/ to .*/, "")}: ${put.file} at ${put.at.map(Math.round)}, ${Math.round(deep)} mm`,
						);
				}
			}
			for (const board of layout.boards) {
				const deep = inTheWay(partOf(board), plain);
				if (deep > 2)
					wrong.add(`${name}: ${board.stuff} at ${board.low}, ${deep}`);
			}
		});
	}
	expect([...wrong].sort()).toEqual([]);
});

test("one goes through the rooms in their order, or over and over through one, and never finds one twice as it was", () => {
	for (const seed of [1, 7, 42]) {
		const house = planned(seed);
		expect(house.map(({ room }) => room)).toEqual([...rooms, ...rooms]);
		house.forEach(({ from }, i) => expect(from).toBe(i * (LONG + GAP)));
		for (const room of rooms) {
			const same = planned(seed, room);
			expect(same.map((one) => one.room)).toEqual(Array(14).fill(room));
			same.slice(1).forEach(({ layout }, i) => {
				expect(JSON.stringify(layout.puts)).not.toBe(
					JSON.stringify(same[i]!.layout.puts),
				);
			});
		}
	}
});
test("the same number finds the same house, and another number another one", () => {
	expect(planned(5)).toEqual(planned(5));
	expect(JSON.stringify(planned(5))).not.toBe(JSON.stringify(planned(6)));
});
test("a room's way out is as wide as the next one's way in, and both meet in the middle", () => {
	const house = [...planned(3), ...rooms.flatMap((room) => planned(3, room))];
	for (const [i, { out, mirrored, place, room }] of house.entries()) {
		const next = house[i + 1];
		if (!next || next.from === 0) continue;
		expect(next.into.doorway, room).toEqual(out.doorway);
		/** Where a half of the way ends, in the world. */
		const end = (one: RoomPlan, { steps }: RoomPlan["out"]) => {
			const { x, y } = steps.at(-1)!;
			const [c, s] = [Math.cos(one.place.heading), Math.sin(one.place.heading)];
			const aside = (one.mirrored ? -1 : 1) * x * MM;
			return [
				one.place.x + c * y * MM - s * aside,
				one.place.z + s * y * MM + c * aside,
			];
		};
		const here = end({ mirrored, place } as RoomPlan, out);
		const there = end(next, next.into);
		expect(Math.hypot(here[0]! - there[0]!, here[1]! - there[1]!)).toBeLessThan(
			0.01,
		);
	}
});

type Bounds = readonly [low: number[], high: number[]];
/** How far a thing reaches, in the room's millimetres. */
function bounds(put: Put): Bounds {
	const [low, high] = [Array(3).fill(Infinity), Array(3).fill(-Infinity)];
	for (const { part, to } of partsOf(household[put.file], put))
		for (let i = 0; i < part.position.length; i += 3)
			for (const [k, row, sign] of [
				[0, 0, 1],
				[1, 2, -1],
				[2, 1, 1],
			] as const) {
				const at =
					(sign *
						(to[row]! * part.position[i]! +
							to[row + 4]! * part.position[i + 1]! +
							to[row + 8]! * part.position[i + 2]! +
							to[row + 12]!)) /
					MM;
				low[k] = Math.min(low[k], at);
				high[k] = Math.max(high[k], at);
			}
	return [low, high];
}
test("everything stands or hangs on something, and nothing in the wall between two rooms bars the way", () => {
	const wrong = new Set<string>();
	const known = new Map<string, Bounds>();
	const boundsOf = (put: Put) => {
		const key = JSON.stringify(put);
		const there = known.get(key) ?? bounds(put);
		known.set(key, there);
		return there;
	};
	for (const seed of [2, 9])
		for (const one of [
			...planned(seed),
			...rooms.flatMap((room) => planned(seed, room).slice(0, 4)),
		]) {
			const { layout, room } = one;
			const [floor, ceiling] = [-layout.drop, layout.high - layout.drop];
			const puts = [...layout.puts, ...doorOut(one)].map(
				(put) => [put, boundsOf(put)] as const,
			);
			const solid: Bounds[] = [
				...puts.map(([, box]) => box),
				...[...layout.boards, ...skirtingOf(one)].map(
					({ low, high }): Bounds => [[...low], [...high]],
				),
			];
			for (const [{ file, at, cut }, [low, high]] of puts) {
				const name = `${room}: ${file} at ${at.map(Math.round)}`;
				const held =
					low[0]! < 25 - layout.left ||
					high[0]! > layout.right - 25 ||
					low[1]! < START + 10 ||
					high[1]! > END - 25 ||
					low[2]! < floor + 8 ||
					high[2]! > ceiling - 8 ||
					solid.some(
						([a, b]) =>
							a !== low &&
							[0, 1, 2].every(
								(k) => a[k]! < high[k]! + 5 && b[k]! > low[k]! - 5,
							),
					);
				if (!held) wrong.add(`${name} hangs in the air`);
				// What reaches through the wall lies beside the way or under one's feet.
				const past = high[1]! > END + 1 || low[1]! < START - 1;
				const crosses = low[0]! < 56 && high[0]! > -56;
				if (!cut && past && crosses && high[2]! > 5 && !doors.has(file))
					wrong.add(`${name} stands in the wall`);
			}
		}
	expect([...wrong].sort()).toEqual([]);
});
/** What stands round the way, or hangs over it, between two rooms. */
const doors = new Set(["E04_front_door", "H04_room_door", "H06_french_window"]);

test("each drop of dew goes with the leaf that it lies on when the wind moves it", () => {
	const steps = buildRoom(planned(3, "garden")[0]!, household);
	let step = steps.next();
	while (!step.done) step = steps.next();
	const { drops } = step.value;
	expect(drops.length).toBeGreaterThan(50);
	for (const { leaf } of drops) {
		expect(Math.hypot(leaf[0], leaf[1], leaf[2])).toBeCloseTo(1);
		// (The leaves are at the upper ends of what grows.)
		expect(leaf[3]).toBeGreaterThan(0.1);
		expect(leaf[3]).toBeLessThanOrEqual(1);
	}
});

test("the light of the day comes from as many places as there are maps for it, in whichever room", () => {
	for (const one of [
		...planned(4),
		...rooms.flatMap((room) => planned(4, room).slice(0, 2)),
	]) {
		const openings = openingsOf(one);
		expect(openings.length, one.room).toBeLessThanOrEqual(PANES);
		const keys = keysOf(one, openings);
		expect(keys, one.room).toHaveLength(KEYS);
		for (const { much } of keys) expect(much, one.room).toBeGreaterThan(0);
	}
});

test("a floor laid of whole pieces ends at the wall", () => {
	const square = {
		stuff: 0,
		position: Float32Array.from(
			[
				[0, 0, 0, 2, 0, 0, 2, 0, 2, 0, 0, 2],
				[0, 0, 4, 2, 0, 4, 2, 0, 6, 0, 0, 6],
			].flat(),
		),
		normal: Float32Array.from({ length: 24 }, (_, i) => Number(i % 3 === 1)),
		on: new Float32Array(24),
		index: Uint32Array.from([0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6]),
	};
	const pile = createPile();
	const to = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
	pile.add(square, { to, within: [-1, 1.7] });
	const { position, index } = pile.heap();
	// The one that reaches over it is shorter, and of the one beyond it nothing is left.
	expect(index).toHaveLength(6);
	const reach = [...index].map((i) => position[i * 3 + 2]!);
	expect(Math.min(...reach)).toBe(0);
	expect(Math.max(...reach)).toBeCloseTo(1.7);
	// Without it all is laid as it is.
	const whole = createPile();
	whole.add(square, { to });
	expect(whole.heap().index).toHaveLength(12);
});
