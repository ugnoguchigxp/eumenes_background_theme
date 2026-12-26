/** The room that is made from values, as a stage: whatever is asked for, one finds one's way in it, is seen, and all in it has the same name. */
import { expect, test } from "bun:test";
import { inside, toWalls, wallAt } from "../src/algorithms/rooms";
import { randomOf } from "../src/algorithms/random";
import type { Values } from "../src/algorithms/values";
import { buildRoom, styleNames } from "../src/rooms";
import type { StagePlan } from "../src/play";
import { routeOf, walked } from "../src/play/ways";
import { roomFor, roomStages } from "../src/stages/rooms/plan";
import { frames, seenFrom, type View } from "../src/stages/view";
import { body } from "./play.fixture";

const { room } = roomStages;
const values = room.values!;
/** Anything that may be asked for, as if by somebody who does not care what goes together. */
function any(of: Values, chance: () => number) {
	const asked: Record<string, number | string> = {};
	for (const [name, own] of Object.entries(of)) {
		if (chance() < 0.4) continue;
		asked[name] =
			"of" in own
				? own.of[Math.floor(chance() * own.of.length)]!
				: own.least + (own.most - own.least) * chance();
	}
	return asked;
}
const chance = randomOf(7, 3);
const rooms = [
	...styleNames.map((style) => ({ style })),
	...Array.from({ length: 28 }, () => any(values as Values, chance)),
];
const apart = (a: readonly number[], b: readonly number[]) =>
	Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);
/** All that is called something in a stage. */
const namesOf = ({ marks, places, shots, seats, fixtures }: StagePlan) =>
	[
		Object.keys(marks),
		Object.keys(places!),
		Object.keys(shots),
		// (One sits on a stool, or on a cushion: that is called the same.)
		[...Object.keys(seats ?? {}), ...Object.keys(fixtures!)]
			.filter((it) => it !== "light")
			.toSorted(),
	] as const;

test("whatever a room is asked for as, all in it is called the same", () => {
	for (const asked of rooms)
		expect(namesOf(room.as!(asked))).toEqual(namesOf(room));
});

test("whatever is asked for, one goes from everywhere to everywhere, and into nothing and nobody", () => {
	const wrong: string[] = [];
	for (const [n, asked] of rooms.entries()) {
		const { stage, planned, placed } = roomFor(asked);
		const { marks } = stage;
		for (const [name, { at, spot }] of Object.entries(marks)) {
			const far = apart(at, spot);
			if (!inside(planned.outline, at) || toWalls(planned.outline, at) < 0.27)
				wrong.push(`${n} ${name} stands in a wall`);
			if (far < 0.499 || far > 0.651) wrong.push(`${n} ${name}: ${far} before`);
			if (!inside(planned.outline, spot))
				wrong.push(`${n} what lies before ${name} is outside`);
		}
		for (const from in marks)
			for (const to in marks) {
				if (from >= to) continue;
				const route = routeOf(stage, from, to)!;
				if (route.marks.length > 2)
					wrong.push(`${n} ${from} ${to} goes by ${route.marks[1]}`);
				const steps = walked(route.line, 0, 0, 0, body);
				const ends = (at: readonly number[]) =>
					Math.min(apart(at, marks[from]!.at), apart(at, marks[to]!.at));
				for (const [other, { at }] of Object.entries(marks))
					if (other !== from && other !== to) {
						const least = Math.min(...steps.map((it) => apart(it.at, at)));
						if (least < 0.5)
							wrong.push(`${n} ${from} ${to}: ${least} from ${other}`);
					}
				for (const { at } of steps)
					if (ends(at) > 0.5 && placed.free(at) < 0.17)
						wrong.push(`${n} ${from} ${to}: ${placed.free(at)} at ${at}`);
			}
	}
	expect(wrong).toEqual([]);
});

test("whatever is asked for can be built, and nothing stands in the table", () => {
	const wrong: string[] = [];
	const more = [
		{ style: "chinese", shape: "octagon" },
		{ doorHead: "round" },
		{ style: "japanese", doorHead: "round" },
		{ door: "lattice", doorHead: "pointed", doorWide: 2.6, doorHigh: 2.8 },
		{ style: "garage", gateOpen: 1 },
		{ style: "warehouse", gates: 3, gate: "sectional", gateOpen: 0.7 },
	];
	for (const [n, asked] of [...rooms, ...more].entries()) {
		const { planned, placed } = roomFor(asked);
		expect(buildRoom(planned).pieces.length).toBeGreaterThan(5);
		const { at, wide, deep } = placed.table;
		for (const it of planned.pillars) {
			const off = [wide, deep].map((size, i) =>
				Math.max(0, Math.abs(it.at[i]! - at[i]!) - size / 2),
			) as [number, number];
			if (Math.hypot(...off) < it.wide / 2)
				wrong.push(`${n} a pillar stands in the table`);
		}
	}
	expect(wrong).toEqual([]);
});

test("nobody stands behind a pillar, where the room is seen as a whole", () => {
	const wrong: string[] = [];
	for (const shape of ["box", "L", "octagon"])
		for (const pillars of [2, 4, 6]) {
			// (There is no other place at the door of that one.)
			if (shape === "L" && pillars === 6) continue;
			const { stage, planned } = roomFor({ style: "chinese", shape, pillars });
			const [ex, , ez] = stage.shots.wide.eye;
			for (const [name, { at }] of Object.entries(stage.marks)) {
				const [ux, uz] = [at[0] - ex, at[1] - ez];
				const long = Math.hypot(ux, uz);
				for (const it of planned.pillars) {
					const [px, pz] = [it.at[0] - ex, it.at[1] - ez];
					const on = (px * ux + pz * uz) / long;
					const off = Math.abs(px * uz - pz * ux) / long;
					if (on > 0 && on < long && off < it.wide / 2 + 0.1)
						wrong.push(`${shape} ${pillars}: ${name}`);
				}
			}
		}
	expect(wrong).toEqual([]);
});

test("what there is no room for is told of, and what there is room for is as it was asked for", () => {
	for (const style of styleNames)
		expect(room.as!({ style }).instead).toBeUndefined();
	const full = {
		shape: "round",
		wide: 12,
		deep: 10,
		doors: 3,
		doorWide: 2.6,
		pillars: 8,
		pillarWide: 0.6,
		windows: 12,
	};
	const { stage, planned } = roomFor(full);
	const openings = planned.walls.flatMap((wall) => wall.openings);
	expect(stage.instead!.windows).toBe(
		openings.filter(({ is }) => is === "window").length,
	);
	expect(stage.instead!.pillars).toBe(planned.pillars.length);
	expect(stage.instead!.wide).toBeUndefined();
});

test("whoever stands anywhere in any room is seen, and nothing but the room is", () => {
	const wrong: string[] = [];
	for (const [n, asked] of rooms.entries()) {
		const { stage, planned } = roomFor(asked);
		const { wide, above } = stage.shots;
		if (!frames(planned, wide as unknown as View))
			wrong.push(`${n} one sees past the room`);
		for (const shot of [wide, above])
			for (const [name, { at }] of Object.entries(stage.marks))
				for (const up of [0, 1.8]) {
					const { x, y } = seenFrom(shot as unknown as View)(at, up);
					if (Math.min(x, 1 - x, y, 1 - y) < 0.02)
						wrong.push(`${n} ${name} is not all seen`);
				}
	}
	expect(wrong).toEqual([]);
});

test("one looks out of a window, and in a hall whose windows are high up at the gate that is open", () => {
	const lookout = (asked: Record<string, number | string>) => {
		const { stage, planned } = roomFor(asked);
		const { at } = stage.marks["by-the-window"]!;
		return planned.walls
			.flatMap(({ openings }, i) =>
				openings.map((it) => ({
					...it,
					far: apart(at, wallAt(planned, i).on(it.at)),
				})),
			)
			.toSorted((a, b) => a.far - b.far)[0]!;
	};
	expect(lookout({ style: "garage" }).is).toBe("window");
	expect(lookout({ style: "warehouse", gateOpen: 1 }).is).toBe("gate");
});

test("whoever is at the switch gets to it, and what is asked for wrongly is put right", () => {
	for (const asked of rooms) {
		const { fixtures, marks } = room.as!(asked);
		const { planned } = roomFor(asked);
		// (Candles have none.)
		const lit = planned.lamps.some(({ kind }) => kind !== "candles");
		expect(!!fixtures!.light).toBe(lit);
		if (!fixtures!.light) continue;
		const { at, high } = fixtures!.light;
		expect(apart(at, marks["inside-door"]!.at)).toBeLessThan(0.6);
		expect(high).toBeWithin(1, 1.2);
	}
	const odd = room.as!({ wide: 900, windows: 2.4, style: "none such", x: 1 });
	expect(Object.keys(odd.marks)).toEqual(Object.keys(room.marks));
	expect(room.as!({ style: "loft" })).toBe(room.as!({ style: "loft" }));
});
