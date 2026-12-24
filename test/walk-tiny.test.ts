import { expect, test } from "bun:test";
import { createPile } from "../src/parts/household/pile";
import { buildRoom, partOf, partsOf } from "../src/themes/walk/tiny/build";
import {
	doorsOf,
	shellOf,
	trimOf,
	type Door,
	type RoomPlan,
} from "../src/themes/walk/tiny/house";
import {
	across,
	CLEAR,
	climbedAt,
	MM,
	rooms,
	spans,
	WALL,
	type Space,
} from "../src/themes/walk/tiny/kinds";
import type { Put } from "../src/themes/walk/tiny/layout";
import { keysOf, openingsOf } from "../src/themes/walk/tiny/lights";
import { KEYS, PANES } from "../src/themes/walk/tiny/rays-glsl";
import { household, planned, wayIn } from "./tiny-house";

type Way = ReturnType<typeof wayIn>;
/** Rooms as they may be found: on the way round the house, and over and over; each with the way through it. */
const found = (seeds: readonly number[], often: number) =>
	seeds.flatMap((seed) => [
		...planned(seed).map((one) => ({ one, way: wayIn(one, seed) })),
		...rooms.flatMap((room) =>
			planned(seed, room)
				.slice(0, often)
				.map((one) => ({ one, way: wayIn(one, seed, room) })),
		),
	]);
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
/** Whether a shape set down by `to` comes between two places of a room at all, both in its millimetres. */
function reaches(
	position: Float32Array,
	to: ArrayLike<number>,
	low: readonly number[],
	high: readonly number[],
) {
	const [least, most] = boxOf(position);
	const ends = (row: number) =>
		[Math.min, Math.max].map((of) =>
			[0, 1, 2].reduce(
				(sum, j) =>
					sum + of(to[j * 4 + row]! * least[j]!, to[j * 4 + row]! * most[j]!),
				to[12 + row]!,
			),
		) as [number, number];
	const [x, up, back] = [ends(0), ends(1), ends(2)];
	return (
		x[0] / MM < high[0]! &&
		x[1] / MM > low[0]! &&
		up[0] / MM < high[2]! &&
		up[1] / MM > low[2]! &&
		-back[1] / MM < high[1]! &&
		-back[0] / MM > low[1]!
	);
}
type Corner = readonly [x: number, y: number, z: number];
/** Whether left is right in what is set down by `to`. */
const turnsRound = (to: ArrayLike<number>) =>
	[0, 1, 2].reduce((sum, k) => {
		const [i, j] = [(k + 1) % 3, (k + 2) % 3];
		return sum + to[k]! * (to[4 + i]! * to[8 + j]! - to[4 + j]! * to[8 + i]!);
	}, 0) < 0;
/** The triangles of a shape set down by `to`, in the room's millimetres, of a thing that may be `cut` off along the way. */
function* trianglesOf(
	{ position, index }: Corners,
	to: ArrayLike<number>,
	cut: Put["cut"] = [-Infinity, Infinity],
) {
	const at = (i: number): Corner => {
		const [x, y, z] = [0, 1, 2].map((k) => position[i * 3 + k]!);
		const [a, b, c] = [0, 1, 2].map(
			(k) =>
				(to[k]! * x! + to[k + 4]! * y! + to[k + 8]! * z! + to[k + 12]!) / MM,
		);
		return [a!, Math.min(cut[1], Math.max(cut[0], -c!)), b!];
	};
	// (What is set down as in a mirror turns its faces round again.)
	const [second, third] = turnsRound(to) ? [2, 1] : [1, 2];
	for (let t = 0; t < index.length; t += 3) {
		const three = [
			at(index[t]!),
			at(index[t + second]!),
			at(index[t + third]!),
		] as const;
		if (!cut.some((end) => three.every(([, y]) => y === end))) yield three;
	}
}
/** How far over what one walks on a thing may lie that one steps on. */
const STEP = 6;
/** Whether a shape set down by `to` reaches into where one walks: how far in millimetres, if it does. */
function inTheWay(
	shape: Corners,
	to: ArrayLike<number>,
	{ start, end }: RoomPlan,
	{ at, points }: Way,
	cut?: Put["cut"],
) {
	const [half, tall] = [CLEAR.half / MM, CLEAR.high / MM];
	const reach = (k: 0 | 2) => points.map((p) => p[k]);
	const low = [Math.min(...reach(0)) - half, start - 60, Math.min(...reach(2))];
	const high = [
		Math.max(...reach(0)) + half,
		end + 60,
		Math.max(...reach(2)) + tall,
	];
	let deepest = 0;
	if (!reaches(shape.position, to, low, high)) return deepest;
	for (const [a, b, c] of trianglesOf(shape, to, cut)) {
		const least = [0, 1, 2].map((k) => Math.min(a[k]!, b[k]!, c[k]!));
		const most = [0, 1, 2].map((k) => Math.max(a[k]!, b[k]!, c[k]!));
		if (least.some((v, k) => v > high[k]!) || most.some((v, k) => v < low[k]!))
			continue;
		// (One climbs up and then down again: nowhere between two places is it lower than at both.)
		if (most[2]! < Math.min(at(least[1]!)[1], at(most[1]!)[1]) + STEP) continue;
		const rows = Math.ceil(
			Math.max(...most.map((v, k) => Math.min(v - least[k]!, 900))) / 4,
		);
		for (let i = 0; i <= rows; i++)
			for (let j = 0; j <= rows - i; j++) {
				const [p, q] = [i / rows, j / rows];
				const [x, y, z] = [0, 1, 2].map(
					(k) => a[k]! + p * (b[k]! - a[k]!) + q * (c[k]! - a[k]!),
				) as [number, number, number];
				if (y < low[1]! || y > high[1]!) continue;
				const [middle, floor] = at(y);
				if (z > floor + STEP && z < floor + tall)
					deepest = Math.max(deepest, half - Math.abs(x - middle));
			}
	}
	return deepest;
}

test("nothing stands where one walks, in any room however it is found", () => {
	const wrong = new Set<string>();
	// (Most things stand in the same place however the room is found.)
	const seen = new Set<string>();
	const isNew = (one: RoomPlan, thing: unknown) => {
		const key = `${one.room} ${JSON.stringify(thing)}`;
		return !seen.has(key) && seen.add(key);
	};
	for (const { one, way } of found([1, 2, 3], 6)) {
		for (const put of [...one.layout.puts, ...doorsOf(one)]) {
			if (!isNew(one, put)) continue;
			for (const { part, to } of partsOf(household[put.file], put)) {
				const deep = inTheWay(part, to, one, way, put.cut);
				if (deep > 2)
					wrong.add(
						`${one.room}: ${put.file} at ${put.at.map(Math.round)}, ${Math.round(deep)} mm`,
					);
			}
		}
		for (const board of [...one.layout.boards, ...trimOf(one)]) {
			if (!isNew(one, board)) continue;
			const deep = inTheWay(partOf(board), plain, one, way);
			if (deep > 2)
				wrong.add(
					`${one.room}: ${board.stuff} at ${board.low.map(Math.round)}, ${Math.round(deep)} mm`,
				);
		}
	}
	expect([...wrong].sort()).toEqual([]);
}, 60_000);

test("wherever one walks there is something under one's feet, right below them", () => {
	const wrong = new Set<string>();
	for (const { one, way } of found([2, 5], 4)) {
		const { layout, start, end, room } = one;
		const feet = way.points
			.filter(([, y]) => y > start - 60 && y < end + 60)
			.map(([x, y, z]) => ({ x, y, z, under: -Infinity }));
		/** (One steps over a joint that is less wide than one's foot is long.) */
		const FOOT = 6;
		const tread = (a: Corner, b: Corner, c: Corner) => {
			const [near, far] = [
				Math.min(a[1], b[1], c[1]),
				Math.max(a[1], b[1], c[1]),
			];
			const area =
				(b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
			if (Math.abs(area) < 1e-6) return;
			for (const foot of feet) {
				if (foot.y < near - FOOT || foot.y > far + FOOT) continue;
				const y = Math.min(far, Math.max(near, foot.y));
				const of = (p: Corner, q: Corner) =>
					((p[0] - foot.x) * (q[1] - y) - (q[0] - foot.x) * (p[1] - y)) / area;
				const [u, v, w] = [of(b, c), of(c, a), of(a, b)];
				if (Math.min(u, v, w) < -1e-6) continue;
				const high = u * a[2] + v * b[2] + w * c[2];
				if (high < foot.z + STEP + 1) foot.under = Math.max(foot.under, high);
			}
		};
		const walked = (
			shape: Corners,
			to: ArrayLike<number>,
			cut?: Put["cut"],
		) => {
			const [low, high] = [0, 2].map((k) => {
				const all = feet.map(({ x, z }) => (k ? z : x));
				return [Math.min(...all) - 40, Math.max(...all) + 40] as const;
			}) as [readonly [number, number], readonly [number, number]];
			if (
				reaches(
					shape.position,
					to,
					[low[0], start - 80, high[0]],
					[low[1], end + 80, high[1]],
				)
			)
				for (const [a, b, c] of trianglesOf(shape, to, cut)) tread(a, b, c);
		};
		for (const put of [...layout.puts, ...doorsOf(one)])
			for (const { part, to } of partsOf(household[put.file], put))
				walked(part, to, put.cut);
		for (const board of [...layout.boards, ...trimOf(one)])
			walked(partOf(board), plain);
		for (const { at, u, v } of [...shellOf(one).shell, ...shellOf(one).ends]) {
			const by = (a: number, b: number): Corner => [
				at[0] + a * u[0] + b * v[0],
				at[1] + a * u[1] + b * v[1],
				at[2] + a * u[2] + b * v[2],
			];
			tread(by(0, 0), by(1, 0), by(1, 1));
			tread(by(0, 0), by(1, 1), by(0, 1));
		}
		// (Between two stones of the garden is a joint, less wide than a step of one so small.)
		const deep = room === "garden" ? 60 : 9;
		for (const { y, z, under } of feet)
			if (z - under > deep)
				wrong.add(
					`${room}: ${Math.round((z - under) * 10) / 10} mm over what lies at ${Math.round(y / 20) * 20}`,
				);
	}
	expect([...wrong].sort()).toEqual([]);
}, 60_000);

/** From wall to wall, all along the road. */
const inARow = (house: readonly RoomPlan[]) =>
	house
		.slice(1)
		.forEach(({ from }, i) => expect(from).toBe(house[i]!.to + WALL));
test("one goes through the rooms in their order, or over and over through one, and never finds one twice as it was", () => {
	for (const seed of [1, 7, 42]) {
		const house = planned(seed);
		const isRoom = ({ room }: RoomPlan) => room !== "hall";
		expect(house.filter(isRoom).map(({ room }) => room)).toEqual([
			...rooms,
			...rooms,
		]);
		inARow(house);
		for (const { from, to, room } of house)
			expect(to - from).toBe(spans[room].long);
		for (const room of rooms) {
			const all = planned(seed, room);
			inARow(all);
			const same = all.filter(isRoom);
			expect(new Set(same.map((one) => one.room))).toEqual(new Set([room]));
			expect(same.length).toBeGreaterThan(9);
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
test("a door is one and the same hole from either side of its wall", () => {
	const houses = [planned(3), ...rooms.map((room) => planned(3, room))];
	for (const house of houses)
		for (const [i, one] of house.entries()) {
			const next = house[i + 1];
			if (!next) continue;
			/** Where a side of the hole is in the world, in the middle of the wall. */
			const side = (plan: RoomPlan, { at, on, low }: Door, x: number) => {
				const { place, mirrored } = plan;
				const [c, s] = [Math.cos(place.heading), Math.sin(place.heading)];
				const along = (at + (on * WALL) / 2 / MM) * MM;
				const aside = (mirrored ? -1 : 1) * x * MM;
				return [
					place.x + c * along - s * aside,
					place.y + low * MM,
					place.z + s * along + c * aside,
				] as const;
			};
			const sides = (plan: RoomPlan, door: Door) =>
				[door.from, door.to]
					.map((x) => side(plan, door, x))
					.toSorted((a, b) => a[0] - b[0] || a[2] - b[2]);
			const [here, there] = [sides(one, one.out), sides(next, next.into)];
			const name = `${one.room} to ${next.room}`;
			expect(next.into.kind, name).toBe(one.out.kind);
			expect(next.into.high, name).toBe(one.out.high);
			here.forEach((p, k) =>
				p.forEach((v, axis) =>
					expect(Math.abs(v - there[k]![axis]!), name).toBeLessThan(0.02),
				),
			);
		}
});
test("over the hall one comes to a door further to the side, and the house stays level all the way round", () => {
	expect(across.aside).toBeGreaterThan(450);
	expect(across.on).toBeGreaterThan(780);
	const round = [...rooms, "hall"] as Space[];
	const climbed = round.map((room) => climbedAt(room, 1e5));
	expect(climbed.reduce((sum, high) => sum + high)).toBe(0);
	for (const room of ["study", "living", "kitchen"] as const)
		expect(climbedAt(room, 1000)).toBeGreaterThan(300);
});

/** Four corners or three of a face that looks along one of a room's ways, laid flat. */
type Laid = { who: string; at: number; corners: (readonly [number, number])[] };
const turnOf = (
	a: readonly [number, number],
	b: readonly [number, number],
	c: readonly [number, number],
) => ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
/** How much of the plane two triangles share. */
function shared(one: Laid["corners"], other: Laid["corners"]) {
	const [a, b, c] = other as [
		Laid["corners"][0],
		Laid["corners"][0],
		Laid["corners"][0],
	];
	const by = turnOf(a, b, c) > 0 ? [a, b, c] : [a, c, b];
	let left = one;
	by.forEach((from, i) => {
		const to = by[(i + 1) % 3]!;
		left = left.flatMap((p, k) => {
			const q = left[(k + 1) % left.length]!;
			const [s, t] = [turnOf(from, to, p), turnOf(from, to, q)];
			const share = s / (s - t);
			return [
				...(s >= 0 ? [p] : []),
				...(s >= 0 !== t >= 0
					? [
							[
								p[0] + (q[0] - p[0]) * share,
								p[1] + (q[1] - p[1]) * share,
							] as const,
						]
					: []),
			];
		});
	});
	return Math.abs(
		left.reduce(
			(sum, p, i) => (i < 2 ? sum : sum + turnOf(left[0]!, left[i - 1]!, p)),
			0,
		),
	);
}
test("no two things show a face in the same place, so that neither flickers through the other", () => {
	const wrong = new Map<string, number>();
	const seen = new Set<string>();
	for (const seed of [1, 4])
		for (const one of [
			...planned(seed),
			...rooms.flatMap((room) => planned(seed, room).slice(0, 2)),
		]) {
			const bins = new Map<string, Laid[]>();
			const { left, right, drop, high } = one.layout;
			const against = [
				[-left, right],
				[one.start, one.end],
				[-drop, high - drop],
			];
			const add = (who: string, corners: readonly Corner[]) => {
				const [a, b, c] = corners as [Corner, Corner, Corner];
				const [u, v] = [b, c].map((p) => p.map((q, k) => q - a[k]!));
				const out = [0, 1, 2].map(
					(k) =>
						u![(k + 1) % 3]! * v![(k + 2) % 3]! -
						u![(k + 2) % 3]! * v![(k + 1) % 3]!,
				);
				const long = Math.hypot(...out);
				const axis = out.findIndex((p) => Math.abs(p) > 0.99999 * long);
				if (long < 60 || axis < 0) return;
				// (One sees the faces of either only from their own side, and none that lies against a wall or the floor.)
				const side = Math.sign(out[axis]!);
				if (Math.abs(a[axis]! - against[axis]![side < 0 ? 0 : 1]!) < 1.5)
					return;
				const key = `${axis}${side}${Math.round(a[axis]!)}`;
				const flat = corners.map((p) =>
					p.filter((_, k) => k !== axis),
				) as unknown as Laid["corners"];
				const bin = bins.get(key) ?? [];
				bin.push({ who, at: a[axis]!, corners: flat });
				bins.set(key, bin);
			};
			const { shell, ends } = shellOf(one);
			for (const { at, u, v } of [...shell, ...ends]) {
				const by = (a: number, b: number): Corner => [
					at[0] + a * u[0] + b * v[0],
					at[1] + a * u[1] + b * v[1],
					at[2] + a * u[2] + b * v[2],
				];
				add("wall", [by(0, 0), by(1, 0), by(1, 1)]);
				add("wall", [by(0, 0), by(1, 1), by(0, 1)]);
			}
			const solid = (
				who: string,
				shape: Corners,
				to: ArrayLike<number>,
				cut?: Put["cut"],
			) => {
				for (const three of trianglesOf(shape, to, cut)) add(who, three);
			};
			[...one.layout.boards, ...trimOf(one)].forEach((board, i) =>
				solid(`${board.stuff} board #${i}`, partOf(board), plain),
			);
			[...one.layout.puts, ...doorsOf(one)].forEach((put, i) => {
				for (const { part, to } of partsOf(household[put.file], put))
					solid(`${put.file} #${i}`, part, to, put.cut);
			});
			for (const bin of bins.values())
				for (const [i, a] of bin.entries())
					for (const b of bin.slice(i + 1)) {
						if (a.who === b.who || Math.abs(a.at - b.at) > 0.3) continue;
						const beside = [0, 1].some((k) => {
							const [p, q] = [a, b].map(({ corners }) =>
								corners.map((c) => c[k]!),
							) as [number[], number[]];
							return (
								Math.max(...p) <= Math.min(...q) ||
								Math.max(...q) <= Math.min(...p)
							);
						});
						if (beside) continue;
						const key = [a.who, b.who]
							.map((who) => who.replace(/ #.*/, ""))
							.sort()
							.join(" and ");
						const much = shared(a.corners, b.corners);
						if (much > 25)
							wrong.set(
								`${one.room}: ${key}`,
								(wrong.get(`${one.room}: ${key}`) ?? 0) + Math.round(much),
							);
					}
			seen.add(one.room);
		}
	expect(seen.size).toBe(rooms.length + 1);
	expect([...wrong].sort()).toEqual([]);
}, 60_000);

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
			const { layout, room, start, end } = one;
			const [floor, ceiling] = [-layout.drop, layout.high - layout.drop];
			const puts = [...layout.puts, ...doorsOf(one)].map(
				(put) => [put, boundsOf(put)] as const,
			);
			const solid: Bounds[] = [
				...puts.map(([, box]) => box),
				...[...layout.boards, ...trimOf(one)].map(({ low, high }): Bounds => [
					[...low],
					[...high],
				]),
			];
			for (const [{ file, at, cut }, [low, high]] of puts) {
				const name = `${room}: ${file} at ${at.map(Math.round)}`;
				const held =
					low[0]! < 25 - layout.left ||
					high[0]! > layout.right - 25 ||
					low[1]! < start + 10 ||
					high[1]! > end - 25 ||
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
				const past = high[1]! > end + 1 || low[1]! < start - 1;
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
